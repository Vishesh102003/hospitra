import express from 'express';
import crypto from 'crypto';
import http from 'http';

const app = express();

// Replicate the exact middleware
app.use(express.json({ 
  limit: '100kb', 
  verify: (req, res, buf) => { 
    console.log('[verify callback] buf length:', buf ? buf.length : 'undefined');
    req.rawBody = buf; 
  } 
}));

app.post('/webhook', (req, res) => {
  console.log('[handler] req.rawBody:', req.rawBody ? `Buffer(${req.rawBody.length})` : 'undefined');
  console.log('[handler] req.body:', req.body);
  
  const secret = 'testsecret';
  const sig = req.headers['x-razorpay-signature'];
  
  // Replicate verifyWebhookSignature
  let isValid = false;
  if (!secret || !req.rawBody || !sig) {
    console.log('[verify] Missing: secret=', !!secret, 'rawBody=', !!req.rawBody, 'sig=', !!sig);
    isValid = false;
  } else {
    const expected = crypto.createHmac('sha256', secret).update(req.rawBody).digest('hex');
    isValid = expected === sig;
    console.log('[verify] Signature valid:', isValid);
  }
  
  res.json({ 
    received: true, 
    rawBodyDefined: req.rawBody !== undefined,
    bodyParsed: !!req.body,
    sigVerified: isValid
  });
});

const server = app.listen(9999, () => {
  console.log('Server listening on 9999\n');
  
  setTimeout(async () => {
    // Test 1: WITH Content-Type
    console.log('=== Test 1: WITH Content-Type header ===');
    const payload1 = JSON.stringify({ event: 'test', id: 'evt_1' });
    const sig1 = crypto.createHmac('sha256', 'testsecret').update(payload1).digest('hex');
    
    await new Promise((resolve) => {
      const r = http.request({
        hostname: 'localhost',
        port: 9999,
        path: '/webhook',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-razorpay-signature': sig1,
          'Content-Length': Buffer.byteLength(payload1),
        }
      }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          console.log('Response:', JSON.parse(data), '\n');
          resolve();
        });
      });
      r.write(payload1);
      r.end();
    });
    
    // Test 2: WITHOUT Content-Type
    console.log('=== Test 2: WITHOUT Content-Type header ===');
    const payload2 = JSON.stringify({ event: 'test', id: 'evt_2' });
    const sig2 = crypto.createHmac('sha256', 'testsecret').update(payload2).digest('hex');
    
    await new Promise((resolve) => {
      const r = http.request({
        hostname: 'localhost',
        port: 9999,
        path: '/webhook',
        method: 'POST',
        headers: {
          // NO Content-Type header
          'x-razorpay-signature': sig2,
          'Content-Length': Buffer.byteLength(payload2),
        }
      }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          console.log('Response:', JSON.parse(data), '\n');
          resolve();
        });
      });
      r.write(payload2);
      r.end();
    });
    
    server.close();
    process.exit(0);
  }, 100);
});
