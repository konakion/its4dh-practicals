-- web.lua · the web server of the practice patient portal (ITS4DH Practical 07).
-- socat accepts each TCP connection on 192.0.2.80:80 and runs this script with the
-- connection as stdin and stdout. One request, one response, close.
-- Static files come from /srv/portal/www. Requests for /api/, /fhir/ and /legacy/ are
-- forwarded to the application backend on 127.0.0.1:8000 (a reverse proxy, like nginx).
local WWW, LOG = '/srv/portal/www', '/var/log/portal/web.log'

local function readline()
  local l = io.read('l')
  if l then l = l:gsub('\r$', '') end
  return l
end
local function log(method, target, code)
  local f = io.open(LOG, 'a')
  if f then f:write(('%s %s %s %d\n'):format(os.date('!%H:%M:%S'), method, target, code)) f:close() end
end
local METHOD, TARGET = '-', '-'
local function send(code, reason, body, ctype, extra)
  body = body or ''
  local out = { ('HTTP/1.1 %d %s'):format(code, reason), 'Server: portal-web' }
  for _, h in ipairs(extra or {}) do out[#out + 1] = h end
  if body ~= '' then out[#out + 1] = 'Content-Type: ' .. ctype end
  out[#out + 1] = 'Content-Length: ' .. #body
  out[#out + 1] = 'Connection: close'
  io.write(table.concat(out, '\r\n'), '\r\n\r\n', METHOD == 'HEAD' and '' or body)
  io.flush()
  log(METHOD, TARGET, code)
  os.exit(0)
end
local HTML = 'text/html; charset=utf-8'

-- ------------------------------------------------------------ parse the request
local first = readline()
if not first or first == '' then os.exit(0) end
local method, target, version = first:match('^(%u+) (%S+) (HTTP/%d%.%d)$')
if not method then send(400, 'Bad Request', '<p>The request line must look like: GET /path HTTP/1.1</p>\n', HTML) end
METHOD, TARGET = method, target
local lines, hdr = {}, {}
while true do
  local l = readline()
  if not l or l == '' then break end
  lines[#lines + 1] = l
  local k, v = l:match('^([^:]+):%s*(.*)$')
  if k then hdr[k:lower()] = v end
end
local n = tonumber(hdr['content-length'] or '0') or 0
local body = n > 0 and (io.read(n) or '') or ''
if version == 'HTTP/1.1' and not hdr['host'] then
  send(400, 'Bad Request', '<p>Bad request: HTTP/1.1 needs a Host header.</p>\n', HTML)
end
local path = target:gsub('%?.*$', '')

-- ------------------------------------------------------------ dynamic: forward to the backend
if path:match('^/api/') or path:match('^/fhir/') or path:match('^/legacy/') then
  local tmp = os.tmpname()
  local f = assert(io.open(tmp, 'w'))
  local keep = {}
  for _, l in ipairs(lines) do if not l:lower():match('^connection:') then keep[#keep + 1] = l end end
  keep[#keep + 1] = 'X-Forwarded-For: ' .. (os.getenv('SOCAT_PEERADDR') or 'unknown')
  keep[#keep + 1] = 'Connection: close'
  f:write(first, '\r\n', table.concat(keep, '\r\n'), '\r\n\r\n', body)
  f:close()
  local p = io.popen('socat -t 5 - TCP:127.0.0.1:8000 < ' .. tmp .. ' 2>/dev/null')
  local answer = p:read('a') or ''
  p:close()
  os.remove(tmp)
  if answer == '' then
    send(502, 'Bad Gateway', '<p>The web server could not reach the application backend.</p>\n', HTML)
  end
  local code = tonumber(answer:match('^HTTP/%d%.%d (%d%d%d)')) or 502
  answer = answer:gsub('\r\n', '\r\nVia: 1.1 portal-web\r\n', 1)
  if METHOD == 'HEAD' then answer = answer:match('^(.-\r\n\r\n)') or answer end
  io.write(answer)
  io.flush()
  log(METHOD, TARGET, code)
  os.exit(0)
end

-- ------------------------------------------------------------ static files
if method ~= 'GET' and method ~= 'HEAD' then
  send(405, 'Method Not Allowed', '', '', { 'Allow: GET, HEAD' })
end
local file = path == '/' and '/index.html' or path
if file:find('%.%.') then send(404, 'Not Found', '<p>There is no file at ' .. path .. '</p>\n', HTML) end
local fh = io.open(WWW .. file, 'rb')
if not fh then send(404, 'Not Found', '<p>There is no file at ' .. path .. '</p>\n', HTML) end
local data = fh:read('a')
fh:close()
local TYPES = { html = HTML, css = 'text/css', js = 'text/javascript' }
send(200, 'OK', data, TYPES[file:match('%.(%w+)$')] or 'application/octet-stream')
