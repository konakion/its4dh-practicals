-- api.lua · the application backend of the practice patient portal (ITS4DH Practical 07).
-- socat accepts each TCP connection on 127.0.0.1:8000 and runs this script. The web server
-- forwards /api/, /fhir/ and /legacy/ requests here. The "database" is a file with one JSON
-- object per line in /var/lib/portal (a real portal would use a database server).
-- All data is fictional.
local DB, LOG = '/var/lib/portal', '/var/log/portal/api.log'
local NULL = setmetatable({}, { __tostring = function() return 'null' end })

-- ------------------------------------------------------------ a small JSON reader
local function decode(s)
  local i = 1
  local function ws() i = s:find('[^ \t\r\n]', i) or #s + 1 end
  local val
  local function str()
    local out = {}
    i = i + 1
    while true do
      local c = s:sub(i, i)
      if c == '' then error('end') end
      if c == '"' then i = i + 1 return table.concat(out) end
      if c == '\\' then
        local e = s:sub(i + 1, i + 1)
        local map = { ['"'] = '"', ['\\'] = '\\', ['/'] = '/', b = '\b', f = '\f', n = '\n', r = '\r', t = '\t' }
        if map[e] then out[#out + 1] = map[e]; i = i + 2
        elseif e == 'u' and s:sub(i + 2, i + 5):match('^%x%x%x%x$') then out[#out + 1] = '?'; i = i + 6
        else error('escape') end
      else
        if c:byte() < 32 then error('control') end
        out[#out + 1] = c; i = i + 1
      end
    end
  end
  function val()
    ws()
    local c = s:sub(i, i)
    if c == '{' then
      local o = {}; i = i + 1; ws()
      if s:sub(i, i) == '}' then i = i + 1 return o end
      while true do
        ws(); if s:sub(i, i) ~= '"' then error('key') end
        local k = str(); ws()
        if s:sub(i, i) ~= ':' then error('colon') end
        i = i + 1; o[k] = val(); ws()
        local d = s:sub(i, i); i = i + 1
        if d == '}' then return o end
        if d ~= ',' then error('comma') end
      end
    elseif c == '[' then
      local a = { _array = true }; i = i + 1; ws()
      if s:sub(i, i) == ']' then i = i + 1 return a end
      while true do
        a[#a + 1] = val(); ws()
        local d = s:sub(i, i); i = i + 1
        if d == ']' then return a end
        if d ~= ',' then error('comma') end
      end
    elseif c == '"' then return str()
    elseif s:sub(i, i + 3) == 'true' then i = i + 4 return true
    elseif s:sub(i, i + 4) == 'false' then i = i + 5 return false
    elseif s:sub(i, i + 3) == 'null' then i = i + 4 return NULL
    else
      local num = s:match('^-?%d+%.?%d*[eE]?[-+]?%d*', i)
      if not num or num == '' or not tonumber(num) then error('value') end
      i = i + #num
      return tonumber(num)
    end
  end
  local ok, v = pcall(function() local x = val(); ws(); if i <= #s then error('trailing') end return x end)
  if ok then return v end
end

-- ------------------------------------------------------------ the database
local function readfile(p) local f = io.open(p) if not f then return '' end local s = f:read('a') f:close() return s end
local function rows(name)
  local out = {}
  for line in readfile(DB .. '/' .. name .. '.db'):gmatch('[^\n]+') do
    out[#out + 1] = { line = line, id = line:match('"id":"([^"]+)"'), obj = decode(line) }
  end
  return out
end
local function save(name, list)
  local f = assert(io.open(DB .. '/' .. name .. '.db', 'w'))
  for _, r in ipairs(list) do f:write(r.line, '\n') end
  f:close()
end
local function num(v) return (math.type and math.type(v) == 'integer' or v == math.floor(v)) and ('%d'):format(v) or ('%g'):format(v) end
local function q(s) return '"' .. s:gsub('\\', '\\\\'):gsub('"', '\\"') .. '"' end
local function line(m)
  return ('{"id":%s,"patientId":%s,"measurement":%s,"value":%s,"unit":%s,"timestamp":%s}'):format(
    q(m.id), q(m.patientId), q(m.measurement), num(m.value), q(m.unit), q(m.timestamp))
end
local function array(list)
  if #list == 0 then return '[]\n' end
  local l = {}
  for _, r in ipairs(list) do l[#l + 1] = '  ' .. r.line end
  return '[\n' .. table.concat(l, ',\n') .. '\n]\n'
end

-- ------------------------------------------------------------ HTTP
local function readline() local l = io.read('l') if l then l = l:gsub('\r$', '') end return l end
local METHOD, TARGET = '-', '-'
local function send(code, reason, body, extra, ctype)
  body = body or ''
  local f = io.open(LOG, 'a')
  if f then
    local why = body:match('^{"error":"(.-)"}') or ''
    f:write(('%s %s %s %d %s\n'):format(os.date('!%H:%M:%S'), METHOD, TARGET, code, why))
    f:close()
  end
  local out = { ('HTTP/1.1 %d %s'):format(code, reason), 'Server: portal-api' }
  for _, h in ipairs(extra or {}) do out[#out + 1] = h end
  if body ~= '' then out[#out + 1] = 'Content-Type: ' .. (ctype or 'application/json') end
  out[#out + 1] = 'Content-Length: ' .. #body
  out[#out + 1] = 'Connection: close'
  io.write(table.concat(out, '\r\n'), '\r\n\r\n', METHOD == 'HEAD' and '' or body)
  io.flush()
  os.exit(0)
end
local function fail(code, reason, msg) send(code, reason, '{"error":' .. q(msg) .. '}\n') end

local first = readline()
if not first or first == '' then os.exit(0) end
local method, target = first:match('^(%u+) (%S+) HTTP/%d%.%d$')
if not method then fail(400, 'Bad Request', 'the request line must look like: GET /path HTTP/1.1') end
METHOD, TARGET = method, target
local hdr = {}
while true do
  local l = readline()
  if not l or l == '' then break end
  local k, v = l:match('^([^:]+):%s*(.*)$')
  if k then hdr[k:lower()] = v end
end
local n = tonumber(hdr['content-length'] or '0') or 0
local body = n > 0 and (io.read(n) or '') or ''
local path, query = target:match('^([^?]*)%??(.*)$')
local get = method == 'GET' or method == 'HEAD'

-- ------------------------------------------------------------ validation
local TYPES = {
  heart_rate = { unit = 'bpm', lo = 20, hi = 250, loinc = '8867-4', display = 'Heart rate', ucum = '/min', uname = 'beats/minute' },
  spo2 = { unit = '%', lo = 50, hi = 100, loinc = '59408-5', display = 'Oxygen saturation by pulse oximetry', ucum = '%', uname = 'percent' },
  temperature = { unit = 'Cel', lo = 30, hi = 45, loinc = '8310-5', display = 'Body temperature', ucum = 'Cel', uname = 'degrees Celsius' },
}
local FIELDS = { 'patientId', 'measurement', 'value', 'unit', 'timestamp' }
local function readjson()
  local ct = (hdr['content-type'] or ''):lower()
  if not ct:match('^application/json') then
    fail(415, 'Unsupported Media Type', 'send JSON with the header Content-Type: application/json')
  end
  local o = decode(body)
  if type(o) ~= 'table' or o._array or o == NULL then fail(400, 'Bad Request', 'the body is not a valid JSON object') end
  return o
end
local function validate(m)
  for _, k in ipairs(FIELDS) do
    if m[k] == nil or m[k] == NULL then fail(400, 'Bad Request', 'missing required field: ' .. k) end
  end
  if type(m.value) ~= 'number' then fail(400, 'Bad Request', 'value must be a number') end
  for _, k in ipairs({ 'patientId', 'measurement', 'unit', 'timestamp' }) do
    if type(m[k]) ~= 'string' then fail(400, 'Bad Request', k .. ' must be a string') end
  end
  if not m.timestamp:match('^%d%d%d%d%-%d%d%-%d%dT%d%d:%d%d:%d%dZ$') then
    fail(400, 'Bad Request', 'timestamp must look like 2026-11-30T09:20:00Z')
  end
  local known = false
  for _, p in ipairs(rows('patients')) do if p.id == m.patientId then known = true end end
  if not known then fail(422, 'Unprocessable Content', 'no patient ' .. m.patientId) end
  local t = TYPES[m.measurement]
  if not t then fail(422, 'Unprocessable Content', 'unknown measurement, use heart_rate, spo2 or temperature') end
  if m.unit ~= t.unit then fail(422, 'Unprocessable Content', ('unit of %s must be %s'):format(m.measurement, t.unit)) end
  if m.value < t.lo or m.value > t.hi then
    fail(422, 'Unprocessable Content', ('%s %s is outside the plausible range %d to %d'):format(m.measurement, num(m.value), t.lo, t.hi))
  end
end

-- ------------------------------------------------------------ routes
local mlist = rows('measurements')
local function find(id) for k, r in ipairs(mlist) do if r.id == id then return r, k end end end

if path == '/_reset' and method == 'POST' then
  -- course helper, only reachable on 127.0.0.1:8000: restore the original data and empty the logs
  os.execute('cp ' .. DB .. '/seed/*.db ' .. DB .. '/ && : > /var/log/portal/web.log')
  local f = io.open(LOG, 'w') if f then f:close() end
  io.write('HTTP/1.1 204 No Content\r\nServer: portal-api\r\nContent-Length: 0\r\nConnection: close\r\n\r\n')
  os.exit(0)

elseif path == '/api/patients' then
  if not get then send(405, 'Method Not Allowed', '', { 'Allow: GET' }) end
  send(200, 'OK', array(rows('patients')))

elseif path:match('^/api/patients/[^/]+$') then
  if not get then send(405, 'Method Not Allowed', '', { 'Allow: GET' }) end
  local pid = path:match('([^/]+)$')
  for _, p in ipairs(rows('patients')) do if p.id == pid then send(200, 'OK', p.line .. '\n') end end
  fail(404, 'Not Found', 'no patient ' .. pid)

elseif path:match('^/api/patients/[^/]+/measurements$') then
  if not get then send(405, 'Method Not Allowed', '', { 'Allow: GET' }) end
  local pid = path:match('^/api/patients/([^/]+)/')
  local known = false
  for _, p in ipairs(rows('patients')) do if p.id == pid then known = true end end
  if not known then fail(404, 'Not Found', 'no patient ' .. pid) end
  local want = query:match('type=([%w_]+)')
  local out = {}
  for _, r in ipairs(mlist) do
    if r.obj and r.obj.patientId == pid and (not want or r.obj.measurement == want) then out[#out + 1] = r end
  end
  send(200, 'OK', array(out))

elseif path == '/api/measurements' then
  if get then send(200, 'OK', array(mlist)) end
  if method ~= 'POST' then send(405, 'Method Not Allowed', '', { 'Allow: GET, POST' }) end
  local m = readjson()
  validate(m)
  local max = 0
  for _, r in ipairs(mlist) do max = math.max(max, tonumber((r.id or ''):match('%d+')) or 0) end
  m.id = ('M%03d'):format(max + 1)
  local l = line(m)
  mlist[#mlist + 1] = { line = l, id = m.id }
  save('measurements', mlist)
  send(201, 'Created', l .. '\n', { 'Location: /api/measurements/' .. m.id })

elseif path:match('^/api/measurements/[^/]+$') then
  local id = path:match('([^/]+)$')
  local r, k = find(id)
  if not r then fail(404, 'Not Found', 'no measurement ' .. id) end
  if get then send(200, 'OK', r.line .. '\n') end
  if method == 'DELETE' then
    table.remove(mlist, k)
    save('measurements', mlist)
    send(204, 'No Content', '')
  end
  if method == 'PUT' or method == 'PATCH' then
    local m = readjson()
    if method == 'PATCH' then
      for _, f in ipairs(FIELDS) do if m[f] == nil then m[f] = r.obj[f] end end
    end
    if m.id ~= nil and m.id ~= id then fail(400, 'Bad Request', 'the id cannot be changed') end
    validate(m)
    m.id = id
    r.line = line(m)
    save('measurements', mlist)
    send(200, 'OK', r.line .. '\n')
  end
  send(405, 'Method Not Allowed', '', { 'Allow: GET, PUT, PATCH, DELETE' })

elseif path:match('^/fhir/Observation/[^/]+$') then
  if not get then send(405, 'Method Not Allowed', '', { 'Allow: GET' }) end
  local id = path:match('([^/]+)$')
  local r = find(id)
  if not r then fail(404, 'Not Found', 'no observation ' .. id) end
  local m, t = r.obj, TYPES[r.obj.measurement]
  local fhir = table.concat({
    '{',
    '  "resourceType": "Observation",',
    '  "id": ' .. q(m.id) .. ',',
    '  "status": "final",',
    '  "category": [{',
    '    "coding": [{',
    '      "system": "http://terminology.hl7.org/CodeSystem/observation-category",',
    '      "code": "vital-signs"',
    '    }]',
    '  }],',
    '  "code": {',
    '    "coding": [{',
    '      "system": "http://loinc.org",',
    '      "code": ' .. q(t.loinc) .. ',',
    '      "display": ' .. q(t.display),
    '    }]',
    '  },',
    '  "subject": { "reference": "Patient/' .. m.patientId .. '" },',
    '  "effectiveDateTime": ' .. q(m.timestamp) .. ',',
    '  "valueQuantity": {',
    '    "value": ' .. num(m.value) .. ',',
    '    "unit": ' .. q(t.uname) .. ',',
    '    "system": "http://unitsofmeasure.org",',
    '    "code": ' .. q(t.ucum),
    '  }',
    '}', '' }, '\n')
  send(200, 'OK', fhir, nil, 'application/fhir+json')

elseif path:match('^/legacy/wearable/[^/]+$') then
  -- another vendor's system: same heart rate, different names and units
  if not get then send(405, 'Method Not Allowed', '', { 'Allow: GET' }) end
  local pid = path:match('([^/]+)$')
  local last
  for _, r in ipairs(mlist) do
    if r.obj and r.obj.patientId == pid and r.obj.measurement == 'heart_rate' then last = r.obj end
  end
  if not last then fail(404, 'Not Found', 'no wearable data for ' .. pid) end
  send(200, 'OK', ('{"user":%s,"pulse":%s,"measurementUnit":"beats/minute","at":%s}\n'):format(
    q(pid), num(last.value), q(last.timestamp:sub(12, 16))))

else
  fail(404, 'Not Found', 'no API endpoint ' .. path)
end
