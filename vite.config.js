import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    server: {
      watch: {
        usePolling: true,
      }
    },
    plugins: [
      {
        name: 'resend-api-middleware',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const url = req.url ? req.url.split('?')[0] : '';
            if (url === '/api/send-email') {
              if (req.method !== 'POST') {
                res.statusCode = 405;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: 'Method not allowed' }));
                return;
              }

              let body = '';
              req.on('data', chunk => { body += chunk; });
              req.on('end', async () => {
                try {
                  const { name, message } = JSON.parse(body || '{}');
                  const apiKey = env.VITE_RESEND_API_KEY || env.RESEND_API_KEY || process.env.RESEND_API_KEY;

                  if (!apiKey) {
                    res.statusCode = 400;
                    res.setHeader('Content-Type', 'application/json');
                    res.end(JSON.stringify({ error: 'Resend API key missing in .env.local file.' }));
                    return;
                  }

                  const resendResponse = await fetch('https://api.resend.com/emails', {
                    method: 'POST',
                    headers: {
                      'Authorization': `Bearer ${apiKey}`,
                      'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                      from: 'GrowTracker Contact <onboarding@resend.dev>',
                      to: ['growtracker55@gmail.com'],
                      subject: `New Query from ${name} (GrowTracker)`,
                      html: `
                        <div style="font-family: system-ui, sans-serif; padding: 24px; color: #1a1a1a; background-color: #f7f1e6; border-radius: 12px;">
                          <h2 style="color: #ec5e27; margin-top: 0;">New GrowTracker Contact Form Submission</h2>
                          <p><strong>Name:</strong> ${name}</p>
                          <p><strong>Message / Query:</strong></p>
                          <div style="background: #ffffff; padding: 16px; border-left: 4px solid #ec5e27; border-radius: 6px; white-space: pre-wrap;">${message}</div>
                        </div>
                      `
                    })
                  });

                  const data = await resendResponse.json();
                  res.statusCode = resendResponse.ok ? 200 : resendResponse.status;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify(data));
                } catch (err) {
                  res.statusCode = 500;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify({ error: err.message }));
                }
              });
              return;
            }
            next();
          });
        }
      }
    ]
  };
});
