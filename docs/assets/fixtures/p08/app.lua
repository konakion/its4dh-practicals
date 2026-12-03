-- app.lua · one application server of the practice patient portal (ITS4DH Practical 08).
-- Started twice, as app1 on 127.0.0.1:8001 and app2 on 127.0.0.1:8002, behind the edge server.
-- socat runs it per connection: lua app.lua NAME. It speaks plain HTTP: TLS ended at the edge.
-- Logins are kept in a file per instance (/var/lib/NAME/sessions), so app2 does not know a
-- session that app1 created: the problem that sticky sessions or a shared store solve.
local NAME = arg[1] or 'app'
local LOG, SESS = '/var/log/portal/' .. NAME .. '.log', '/var/lib/' .. NAME .. '/sessions'
local PEER = os.getenv('SOCAT_PEERADDR') or 'unknown'
local PATIENTS = {
  P001 = '{"id":"P001","name":"Mara Weber","ward":3,"room":12}',
  P002 = '{"id":"P002","name":"Aylin Demir","ward":3,"room":14}',
  P003 = '{"id":"P003","name":"Jonas Berg","ward":3,"room":15}',
}
local function rl() local l = io.read('l') if l then l = l:gsub('\r$', '') end return l end
local first = rl()
if not first then os.exit(0) end
local method, target = first:match('^(%u+) (%S+) HTTP/1%.1$')
local hdr = {}
while true do
  local l = rl()
  if not l or l == '' then break end
  local k, v = l:match('^([^:]+):%s*(.*)$')
  if k then hdr[k:lower()] = v end
end
local n = tonumber(hdr['content-length'] or '0') or 0
local body = n > 0 and (io.read(n) or '') or ''
local function send(code, reason, text, extra)
  local out = { ('HTTP/1.1 %d %s'):format(code, reason), 'Server: portal-app', 'X-Served-By: ' .. NAME }
  for _, h in ipairs(extra or {}) do out[#out + 1] = h end
  out[#out + 1] = 'Content-Type: application/json'
  out[#out + 1] = 'Content-Length: ' .. #text
  out[#out + 1] = 'Connection: close'
  io.write(table.concat(out, '\r\n'), '\r\n\r\n', text)
  io.flush()
  local f = io.open(LOG, 'a')
  if f then
    f:write(('%s from %s for %s %s %s %d\n'):format(os.date('!%H:%M:%S'), PEER, hdr['x-forwarded-for'] or '-', method or '-', target or '-', code))
    f:close()
  end
  os.exit(0)
end
if not method then send(400, 'Bad Request', '{"error":"bad request line"}\n') end
local path = target:gsub('%?.*$', '')

local id = path:match('^/api/patients/(P%d%d%d)$')
if id and method == 'GET' then
  if PATIENTS[id] then send(200, 'OK', PATIENTS[id] .. '\n') end
  send(404, 'Not Found', '{"error":"no patient ' .. id .. '"}\n')
end
if path == '/api/health' then send(200, 'OK', '{"status":"up","server":"' .. NAME .. '"}\n') end
if path == '/api/login' and method == 'POST' then
  local user = body:match('user=(%w+)')
  if not user then send(400, 'Bad Request', '{"error":"send user=NAME"}\n') end
  local r = io.open('/dev/urandom', 'rb')
  local sid = (r:read(6):gsub('.', function(c) return ('%02x'):format(c:byte()) end)) r:close()
  local f = io.open(SESS, 'a')
  f:write(sid, ' ', user, '\n') f:close()
  send(200, 'OK', '{"user":"' .. user .. '","loggedIn":true}\n', { 'Set-Cookie: session=' .. sid .. '; Secure; HttpOnly' })
end
if path == '/api/me' then
  local sid = (hdr['cookie'] or ''):match('session=(%x+)')
  local f = sid and io.open(SESS, 'r')
  if f then
    for l in f:lines() do
      local s, u = l:match('^(%x+) (%w+)$')
      if s == sid then f:close() send(200, 'OK', '{"user":"' .. u .. '"}\n') end
    end
    f:close()
  end
  send(401, 'Unauthorized', '{"error":"not logged in"}\n')
end
send(404, 'Not Found', '{"error":"no such address"}\n')
