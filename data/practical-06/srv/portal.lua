-- portal.lua · the practice patient portal of ITS4DH Practical 06.
-- A tiny HTTP/1.1 server: socat accepts each TCP connection on 192.0.2.80:80 and runs
-- this script with the connection as stdin and stdout. One request, one response, close.
-- All data is fictional. State (appointments, sessions) lives in /var/portal.
local STATE = '/var/portal'

local function readline()
  local l = io.read('l')
  if l then l = l:gsub('\r$', '') end
  return l
end

local function send(code, reason, body, headers)
  body = body or ''
  local out = { ('HTTP/1.1 %d %s'):format(code, reason), 'Server: portal-demo' }
  for _, h in ipairs(headers or {}) do out[#out + 1] = h end
  if body ~= '' then
    local json = body:sub(1, 1) == '{' or body:sub(1, 1) == '['
    out[#out + 1] = 'Content-Type: ' .. (json and 'application/json' or 'text/html; charset=utf-8')
  end
  out[#out + 1] = 'Content-Length: ' .. #body
  out[#out + 1] = 'Connection: close'
  io.write(table.concat(out, '\r\n'), '\r\n\r\n', HEAD and '' or body)
  io.flush()
  os.exit(0)
end

HEAD = false
local function readfile(p) local f = io.open(p) if not f then return nil end local s = f:read('a') f:close() return s end
local function writefile(p, s) local f = assert(io.open(p, 'w')) f:write(s) f:close() end

-- ------------------------------------------------------------ parse the request
local first = readline()
if not first or first == '' then os.exit(0) end
local method, target, version = first:match('^(%u+) (%S+) (HTTP/%d%.%d)$')
if not method then send(400, 'Bad Request', '<p>The request line must look like: GET /path HTTP/1.1</p>\n') end
local hdr = {}
while true do
  local l = readline()
  if not l or l == '' then break end
  local k, v = l:match('^([^:]+):%s*(.*)$')
  if k then hdr[k:lower()] = v end
end
local body = ''
local n = tonumber(hdr['content-length'] or '0') or 0
if n > 0 then body = io.read(n) or '' end
if version == 'HTTP/1.1' and not hdr['host'] then
  send(400, 'Bad Request', '<p>Bad request: HTTP/1.1 needs a Host header.</p>\n')
end
local path = target:gsub('%?.*$', '')
if method == 'HEAD' then HEAD = true; method = 'GET' end

-- ------------------------------------------------------------ who is asking?
local TOKENS = { ['nurse-7f3a'] = 'nurse', ['reception-91bc'] = 'reception' }
local function role()
  local a = hdr['authorization'] or ''
  local t = a:match('^Bearer%s+(%S+)$')
  return t and TOKENS[t]
end
local function session()
  local c = hdr['cookie'] or ''
  local s = c:match('session=([%w%-]+)')
  if s and readfile(STATE .. '/session-' .. s) then return readfile(STATE .. '/session-' .. s):gsub('\n$', '') end
end

-- ------------------------------------------------------------ routes
local PAGE = '<!doctype html>\n<title>Example Hospital · Patient Portal</title>\n<h1>Example Hospital · Patient Portal</h1>\n<p>Fictional data, for practice only.</p>\n'

if path == '/' then
  if method ~= 'GET' then send(405, 'Method Not Allowed', '', { 'Allow: GET, HEAD' }) end
  send(200, 'OK', PAGE)

elseif path == '/patients' then
  if method ~= 'GET' then send(405, 'Method Not Allowed', '', { 'Allow: GET' }) end
  send(200, 'OK', '<!doctype html>\n<h1>Ward 3 · Patients</h1>\n<p>Bed 12: M. Weber</p>\n<p>Bed 14: A. Schulz</p>\n')

elseif path == '/patients/12' then
  send(200, 'OK', '{"id":12,"name":"M. Weber","ward":3,"bed":12}\n')

elseif path:match('^/patients/%d+$') then
  send(404, 'Not Found', '{"error":"no patient with this number"}\n')

elseif path == '/patients/12/notes' then
  local r = role()
  if not r then send(401, 'Unauthorized', '{"error":"log in first"}\n', { 'WWW-Authenticate: Bearer' }) end
  if r ~= 'nurse' then send(403, 'Forbidden', '{"error":"your role may not read clinical notes"}\n') end
  send(200, 'OK', '{"patient":12,"note":"slept well, no fever"}\n')

elseif path == '/login' then
  if method ~= 'POST' then send(405, 'Method Not Allowed', '', { 'Allow: POST' }) end
  local user = body:match('user=([%w%.%-]+)')
  if not user then send(400, 'Bad Request', '{"error":"send user=NAME"}\n') end
  writefile(STATE .. '/session-7f3a', user .. '\n')
  send(200, 'OK', '{"welcome":"' .. user .. '"}\n', { 'Set-Cookie: session=7f3a; HttpOnly' })

elseif path == '/me' then
  local who = session()
  if not who then send(401, 'Unauthorized', '{"error":"who are you? no valid session cookie"}\n') end
  send(200, 'OK', '{"user":"' .. who .. '"}\n')

elseif path == '/appointments' then
  local list = readfile(STATE .. '/appointments') or ''
  if method == 'GET' then
    local items = {}
    for line in list:gmatch('[^\n]+') do items[#items + 1] = line end
    send(200, 'OK', '[' .. table.concat(items, ',') .. ']\n')
  elseif method == 'POST' then
    local date = body:match('"date"%s*:%s*"([%d%-]+)"')
    if not date then send(400, 'Bad Request', '{"error":"send JSON with a date, for example {\\"date\\":\\"2026-12-01\\"}"}\n') end
    local id = tonumber(readfile(STATE .. '/next') or '88')
    writefile(STATE .. '/next', tostring(id + 1))
    local item = ('{"id":%d,"date":"%s"}'):format(id, date)
    writefile(STATE .. '/appointments', list .. item .. '\n')
    send(201, 'Created', item .. '\n', { 'Location: /appointments/' .. id })
  else
    send(405, 'Method Not Allowed', '', { 'Allow: GET, POST' })
  end

elseif path:match('^/appointments/%d+$') then
  local id = path:match('(%d+)$')
  local list = readfile(STATE .. '/appointments') or ''
  local item = list:match('({"id":' .. id .. ',[^\n]*})')
  if not item then send(404, 'Not Found', '{"error":"no appointment with this id"}\n') end
  if method == 'GET' then send(200, 'OK', item .. '\n') end
  if method == 'DELETE' then send(403, 'Forbidden', '{"error":"appointments can only be cancelled by phone"}\n') end
  send(405, 'Method Not Allowed', '', { 'Allow: GET, DELETE' })

elseif path == '/portal-old' then
  send(301, 'Moved Permanently', '', { 'Location: /' })

elseif path == '/reports/q3' then
  send(500, 'Internal Server Error', '{"error":"the report database is not available"}\n')

else
  send(404, 'Not Found', '<p>There is no page at ' .. path .. '</p>\n')
end
