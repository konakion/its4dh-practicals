-- edge.lua · the edge server of the practice patient portal (ITS4DH Practical 08).
-- socat accepts each TCP connection and runs this script with the connection as stdin/stdout.
--   lua edge.lua        port 443: ward-TLS (a teaching model of the TLS 1.3 handshake with toy
--                       key sizes), then a reverse proxy with round-robin load balancing and a
--                       health check to the application servers app1 (127.0.0.1:8001) and
--                       app2 (127.0.0.1:8002). TLS ends here: the inner hop is plain HTTP.
--   lua edge.lua http   port 80: no TLS, only a redirect to https://.
local C = require('wardcrypto')
local socket = require('socket')
local DIR, LOG, RR = '/srv/edge', '/var/log/edge.log', '/run/edge/next'
local BACKENDS = { { name = 'app1', port = 8001 }, { name = 'app2', port = 8002 } }
local PEER = os.getenv('SOCAT_PEERADDR') or 'unknown'

local function log(line)
  local f = io.open(LOG, 'a')
  if f then f:write(os.date('!%H:%M:%S '), line, '\n') f:close() end
end

-- ------------------------------------------------------------ port 80: redirect only
if arg[1] == 'http' then
  local first = (io.read('l') or ''):gsub('\r$', '')
  local target = first:match('^%u+ (%S+) HTTP') or '/'
  repeat local l = io.read('l') until not l or l:gsub('\r$', '') == ''
  local body = 'Moved to https://portal.example.org' .. target .. '\n'
  io.write('HTTP/1.1 301 Moved Permanently\r\nServer: portal-edge\r\nLocation: https://portal.example.org', target,
    '\r\nContent-Type: text/plain\r\nContent-Length: ', #body, '\r\nConnection: close\r\n\r\n', body)
  io.flush()
  log(('%s http %s -> 301 to https'):format(PEER, target))
  os.exit(0)
end

-- ------------------------------------------------------------ the handshake
local function fail(msg) log(('%s handshake failed: %s'):format(PEER, msg)) io.write('ALERT ', msg, '\n') io.flush() os.exit(0) end
local hello = io.read('l')
if not hello then os.exit(0) end
local sni, ashare = hello:match('^ClientHello ward%-tls/1 sni=(%S+) share=(%d+)$')
if not sni then fail('expected a ClientHello') end
if sni ~= 'portal.example.org' then fail('no certificate for ' .. sni) end
local A = math.tointeger(tonumber(ashare))
if not A or A < 2 or A >= C.P - 1 then fail('bad key share') end

local key = assert(C.readkey(DIR .. '/portal.key'))
local chain = assert(C.readfile(DIR .. '/portal.chain'))
local b = C.randomexp()
local B = C.powmod(C.G, b, C.P)
local shello = ('ServerHello ward-tls/1 share=%d'):format(B)
io.write(shello, '\n')
local t = hello .. '\n' .. shello .. '\n'
local k = C.derive(C.powmod(A, b, C.P), t)
local sc, cc = 0, 0
local function send(plain) io.write(C.seal(k.s, sc, plain)) sc = sc + 1 end
local function recv() local m, err = C.open(k.c, cc, function(n) return io.read(n) end) cc = cc + 1 return m, err end
send(chain)                                             -- Certificate
t = t .. chain
local proof = C.sign(key.private, C.hex(C.sha256(t)))  -- CertificateVerify
send(proof)
t = t .. proof
local fin = C.hex(C.hmac(k.secret, 'server finished' .. t)) -- Finished
send(fin)
t = t .. fin
io.flush()
local cfin, err = recv()
if not cfin then fail(err) end
if cfin ~= C.hex(C.hmac(k.secret, 'client finished' .. t)) then fail('client Finished does not match') end

-- ------------------------------------------------------------ the request, decrypted
local req
req, err = recv()
if not req then fail(err) end
local head, body = req:match('^(.-\r\n)\r\n(.*)$')
head = head or req
local first = head:match('^([^\r\n]*)')
local method, target = first:match('^(%u+) (%S+) HTTP/1%.1$')
local function reply(code, reason, text)
  local r = ('HTTP/1.1 %d %s\r\nServer: portal-edge\r\nContent-Type: text/plain\r\nContent-Length: %d\r\nConnection: close\r\n\r\n%s'):format(code, reason, #text, text)
  send(r) io.flush()
  log(('%s %s %s -> edge %d'):format(PEER, method or '-', target or '-', code))
  os.exit(0)
end
if not method then reply(400, 'Bad Request', 'bad request line\n') end
if not target:match('^/api/') then reply(404, 'Not Found', 'only /api/ is served here\n') end

local keep = {}
for l in head:gmatch('[^\r\n]+') do
  if l ~= first and not l:lower():match('^connection:') then keep[#keep + 1] = l end
end
keep[#keep + 1] = 'X-Forwarded-For: ' .. PEER
keep[#keep + 1] = 'X-Forwarded-Proto: https'
keep[#keep + 1] = 'Connection: close'
local inner = first .. '\r\n' .. table.concat(keep, '\r\n') .. '\r\n\r\n' .. (body or '')

-- ------------------------------------------------------------ round robin with a health check
local f = io.open(RR, 'r')
local next = f and tonumber(f:read('l')) or 1
if f then f:close() end
for try = 0, #BACKENDS - 1 do
  local i = (next - 1 + try) % #BACKENDS + 1
  local be = BACKENDS[i]
  local s = socket.tcp()
  s:settimeout(1)
  if s:connect('127.0.0.1', be.port) then
    local w = io.open(RR, 'w')
    if w then w:write(i % #BACKENDS + 1, '\n') w:close() end
    s:send(inner)
    s:settimeout(5)
    local answer = s:receive('*a') or ''
    s:close()
    if answer == '' then reply(502, 'Bad Gateway', 'the application server did not answer\n') end
    send(answer) io.flush()
    log(('%s %s %s -> %s %s'):format(PEER, method, target, be.name, answer:match('^HTTP/1%.1 (%d+)') or '?'))
    os.exit(0)
  end
  s:close()
  log(('health check: %s 127.0.0.1:%d is down, skipped'):format(be.name, be.port))
end
reply(503, 'Service Unavailable', 'no application server is up\n')
