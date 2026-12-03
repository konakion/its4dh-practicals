-- wardcrypto.lua · teaching cryptography for ITS4DH Practical 08 (installed as a Lua module).
-- SHA-256 and HMAC-SHA256 are the real algorithms (FIPS 180-4, RFC 2104) and give the same
-- results as sha256sum or openssl. Everything with keys (Diffie-Hellman, Schnorr signatures,
-- certificates, the ward-TLS handshake) uses a TOY group of 31-bit numbers so that it runs fast in
-- plain Lua: the steps are the real ones, the sizes are far too small for real security.
local M = {}

-- ------------------------------------------------------------------ SHA-256
local K = {
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
}
local F = 0xffffffff
local IV = { 0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19 }
local w = {}
-- one 64-byte block at position pos of msg into the state H (rotations written out: faster in Lua)
local function compress(H, msg, pos)
  for i = 1, 16 do w[i] = string.unpack('>I4', msg, pos + (i - 1) * 4) end
  for i = 17, 64 do
    local a, b = w[i - 15], w[i - 2]
    local s0 = ((a >> 7) | (a << 25)) ~ ((a >> 18) | (a << 14)) ~ (a >> 3)
    local s1 = ((b >> 17) | (b << 15)) ~ ((b >> 19) | (b << 13)) ~ (b >> 10)
    w[i] = (w[i - 16] + s0 + w[i - 7] + s1) & F
  end
  local a, b, c, d, e, f, g, h = H[1], H[2], H[3], H[4], H[5], H[6], H[7], H[8]
  for i = 1, 64 do
    local S1 = ((e >> 6) | (e << 26)) ~ ((e >> 11) | (e << 21)) ~ ((e >> 25) | (e << 7))
    local t1 = (h + (S1 & F) + ((e & f) ~ (~e & g)) + K[i] + w[i]) & F
    local S0 = ((a >> 2) | (a << 30)) ~ ((a >> 13) | (a << 19)) ~ ((a >> 22) | (a << 10))
    local t2 = ((S0 & F) + ((a & b) ~ (a & c) ~ (b & c))) & F
    h, g, f, e, d, c, b, a = g, f, e, (d + t1) & F, c, b, a, (t1 + t2) & F
  end
  H[1], H[2], H[3], H[4] = (H[1] + a) & F, (H[2] + b) & F, (H[3] + c) & F, (H[4] + d) & F
  H[5], H[6], H[7], H[8] = (H[5] + e) & F, (H[6] + f) & F, (H[7] + g) & F, (H[8] + h) & F
end
-- SHA-256 of msg, optionally continuing from a state H after `done` bytes (used by HMAC)
local function sha(msg, H, done)
  H = H and { table.unpack(H) } or { table.unpack(IV) }
  local len = #msg + (done or 0)
  msg = msg .. '\128' .. string.rep('\0', (55 - len) % 64) .. string.pack('>I8', len * 8)
  for pos = 1, #msg, 64 do compress(H, msg, pos) end
  return string.pack('>I4I4I4I4I4I4I4I4', table.unpack(H))
end
function M.sha256(msg) return sha(msg) end

function M.hex(s) return (s:gsub('.', function(c) return ('%02x'):format(c:byte()) end)) end
function M.unhex(s) return (s:gsub('%x%x', function(x) return string.char(tonumber(x, 16)) end)) end

local pads = {}
-- HMAC (RFC 2104). The states after the padded key blocks are kept, so a key costs its two
-- blocks only once per program run.
function M.hmac(key, msg)
  local p = pads[key]
  if not p then
    local k = #key > 64 and M.sha256(key) or key
    k = k .. string.rep('\0', 64 - #k)
    local hi, ho = { table.unpack(IV) }, { table.unpack(IV) }
    compress(hi, (k:gsub('.', function(c) return string.char(c:byte() ~ 0x36) end)), 1)
    compress(ho, (k:gsub('.', function(c) return string.char(c:byte() ~ 0x5c) end)), 1)
    p = { hi, ho }
    pads[key] = p
  end
  return sha(sha(msg, p[1], 64), p[2], 64)
end

-- ------------------------------------------------------------------ the toy group
-- P = 2Q + 1 is a safe prime just below 2^31, G = 4 generates the subgroup of prime order Q.
M.P, M.Q, M.G = 2147483579, 1073741789, 4

local function mulmod(a, b, m)              -- a, b < m < 2^31: the product fits in 64 bits
  return (a % m) * (b % m) % m
end
function M.powmod(b, e, m)
  local r = 1
  b = b % m
  while e > 0 do
    if e & 1 == 1 then r = mulmod(r, b, m) end
    b = mulmod(b, b, m)
    e = e >> 1
  end
  return r
end
M.mulmod = mulmod

-- a hash as a number below Q (the first 8 bytes, top bit cleared)
function M.hnum(s) return (string.unpack('>I8', M.sha256(s)) & 0x7fffffffffffffff) % M.Q end
function M.num(x) return ('%08x'):format(x) end
function M.parsenum(s) return s and s:match('^%x+$') and #s <= 16 and tonumber(s, 16) or nil end

-- ------------------------------------------------------------------ Schnorr signatures
-- private key x, public key y = G^x mod P.  sign: k from x and the message (deterministic),
-- r = G^k, e = H(r, message), s = k + x*e (mod Q).  verify: G^s * y^(-e) must give r again.
function M.public(x) return M.powmod(M.G, x, M.P) end
function M.sign(x, msg)
  local k = M.hnum('nonce' .. M.num(x) .. msg)
  if k == 0 then k = 1 end
  local r = M.powmod(M.G, k, M.P)
  local e = M.hnum(M.num(r) .. msg)
  local s = (k + mulmod(x, e, M.Q)) % M.Q
  return M.num(e) .. M.num(s)
end
function M.verify(y, msg, sig)
  if type(sig) ~= 'string' or not sig:match('^%x+$') or #sig ~= 16 then return false end
  local e, s = tonumber(sig:sub(1, 8), 16), tonumber(sig:sub(9), 16)
  if not e or not s or e < 0 or s < 0 or e >= M.Q or s >= M.Q then return false end
  local r = mulmod(M.powmod(M.G, s, M.P), M.powmod(y, (M.Q - e) % M.Q, M.P), M.P)
  return M.hnum(M.num(r) .. msg) == e
end

-- ------------------------------------------------------------------ key and certificate files
function M.readfile(p) local f = io.open(p, 'rb'); if not f then return nil end; local s = f:read('a'); f:close(); return s end
-- key files: "name: ...\nprivate: hex" or "name: ...\npublic: hex"
function M.readkey(p)
  local s = M.readfile(p)
  if not s then return nil, 'cannot read ' .. p end
  local k = { name = s:match('name: ([^\n]+)'), private = M.parsenum(s:match('private: (%x+)')), public = M.parsenum(s:match('public: (%x+)')) }
  if not k.private and not k.public then return nil, p .. ' is not a key file' end
  if k.private and not k.public then k.public = M.public(k.private) end
  return k
end

-- certificate: "Field: value" lines; the signature covers every line before "Signature:"
function M.parsecert(text)
  local c, body = {}, text:match('^(.-)Signature:') or text
  for line in text:gmatch('[^\n]+') do
    local k, v = line:match('^(%a[%a ]*):%s+(.*)$')
    if k then c[k] = v end
  end
  c.body = body
  c.subject = c['Subject'] and c['Subject']:match('CN=(.+)$')
  c.issuer = c['Issuer'] and c['Issuer']:match('CN=(.+)$')
  c.key = M.parsenum(c['Public key'])
  c.sig = c['Signature']
  c.names = {}
  for n in (c['Names'] or ''):gmatch('[^,%s]+') do if n ~= '-' then c.names[#c.names + 1] = n end end
  return c
end
function M.splitcerts(text)
  local out = {}
  for block in (text .. '\n'):gmatch('(Certificate\n.-Signature:%s+%x+)\n') do out[#out + 1] = M.parsecert(block .. '\n') end
  return out
end
M.TRUST = '/etc/ward-trust'          -- the trust store: one file per root certificate
function M.trusted()
  local roots = {}
  local p = io.popen('ls ' .. M.TRUST .. ' 2>/dev/null')
  for f in p:lines() do
    local c = M.parsecert(M.readfile(M.TRUST .. '/' .. f) or '')
    if c.subject then roots[c.subject] = c end
  end
  p:close()
  return roots
end
local function covers(c, host)
  for _, n in ipairs(c.names) do
    if n == host then return true end
    local rest = n:match('^%*%.(.+)$')
    if rest and host:match('^[^.]+%.(.+)$') == rest then return true end
  end
  return false
end
-- walk the chain from the server certificate to a root in the trust store.
-- returns ok, list of steps {cert, signedby, sigok, dateok}, reason
function M.checkchain(certs, host, today)
  today = today or os.date('!%Y-%m-%d')
  local roots, steps = M.trusted(), {}
  local leaf = certs[1]
  if not leaf then return false, steps, 'no certificate' end
  local cur, pool = leaf, { table.unpack(certs, 2) }
  for _ = 1, 5 do
    local issuer
    for _, c in ipairs(pool) do if c.subject == cur.issuer then issuer = c end end
    local root = roots[cur.issuer]
    local by = root or issuer
    if not root and cur.issuer == cur.subject then by = nil end   -- self-signed, but not in the trust store
    local st = { cert = cur, by = by, root = root ~= nil }
    st.dateok = (cur['Not before'] or '9') <= today and today <= (cur['Not after'] or '0')
    st.sigok = by and by.key and M.verify(by.key, cur.body, cur.sig) or false
    steps[#steps + 1] = st
    if not by then return false, steps, ('"%s" is not in the trust store%s'):format(cur.issuer or '?', cur.issuer == cur.subject and ' (it signed its own certificate)' or ', and nobody sent its certificate') end
    if not st.sigok then return false, steps, ('the signature on "%s" does not match the key of "%s"'):format(cur.subject, by.subject) end
    if not st.dateok then return false, steps, ('"%s" is valid from %s to %s, not today (%s)'):format(cur.subject, cur['Not before'], cur['Not after'], today) end
    if root then
      if not covers(leaf, host) then return false, steps, ('the certificate is for %s, not for %s'):format(table.concat(leaf.names, ', '), host) end
      return true, steps
    end
    cur = issuer
  end
  return false, steps, 'chain too long'
end

-- ------------------------------------------------------------------ ward-TLS records
-- the record cipher: a TOY stream cipher (splitmix64 keystream seeded by the key and the record
-- number), standing in for AES-GCM or ChaCha20, because SHA-256 in Lua is too slow for a keystream.
-- Each record: 2-byte length, ciphertext, 16-byte HMAC-SHA256 tag.
function M.crypt(key, counter, data)
  local x = string.unpack('>I8', key) ~ (counter * -7046029254386353131)
  local out, ks = {}, ''
  for pos = 1, #data, 8 do
    x = x + -7046029254386353131
    local z = x
    z = (z ~ (z >> 30)) * -4658895280553007687
    z = (z ~ (z >> 27)) * -7723592293110705685
    z = z ~ (z >> 31)
    ks = string.pack('>i8', z)
    local chunk = data:sub(pos, pos + 7)
    out[#out + 1] = (chunk:gsub('()(.)', function(j, c) return string.char(c:byte() ~ ks:byte(j)) end))
  end
  return table.concat(out)
end
function M.seal(keys, counter, plain)
  local ct = M.crypt(keys.enc, counter, plain)
  return string.pack('>I2', #ct) .. ct .. M.hmac(keys.mac, string.pack('>I8', counter) .. ct):sub(1, 16)
end
-- read one record with read(n); nil, reason when the tag does not match
function M.open(keys, counter, read)
  local h = read(2)
  if not h or #h < 2 then return nil, 'connection closed' end
  local n = string.unpack('>I2', h)
  local ct = n > 0 and read(n) or ''
  local tag = read(16)
  if not ct or #ct < n or not tag then return nil, 'connection closed' end
  if M.hmac(keys.mac, string.pack('>I8', counter) .. ct):sub(1, 16) ~= tag then return nil, 'record was changed on the way (tag does not match)' end
  return M.crypt(keys.enc, counter, ct)
end
function M.derive(shared, transcript)
  local secret = M.hmac(M.num(shared), 'ward-tls 1 ' .. transcript)
  return {
    secret = secret,
    c = { enc = M.hmac(secret, 'client key'), mac = M.hmac(secret, 'client mac') },
    s = { enc = M.hmac(secret, 'server key'), mac = M.hmac(secret, 'server mac') },
  }
end
function M.randomexp()
  local f = io.open('/dev/urandom', 'rb')
  local b = f:read(8); f:close()
  local x = (string.unpack('>I8', b) & 0x7fffffffffffffff) % (M.Q - 2) + 2
  return x
end

return M
