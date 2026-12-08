// Generates the keys needed for push reminders and prints exactly where each goes.
//   npm run gen:vapid
import { randomBytes } from 'node:crypto'
import { generateVAPIDKeys } from 'web-push'

const { publicKey, privateKey } = generateVAPIDKeys()
const cronSecret = randomBytes(24).toString('base64url')

console.log(`
Push reminder keys generated. Keep the private values secret.

1) Add this line to .env.local (and to your hosting provider's environment variables):

   VITE_VAPID_PUBLIC_KEY=${publicKey}

2) Give the reminder function its secrets (replace you@example.com with your email):

   npx supabase secrets set VAPID_PUBLIC_KEY=${publicKey} VAPID_PRIVATE_KEY=${privateKey} VAPID_SUBJECT=mailto:you@example.com CRON_SECRET=${cronSecret}

3) Let the 5-minute scheduler call the function. In Supabase → SQL Editor, run
   (replace YOUR-PROJECT-REF):

   select vault.create_secret('https://YOUR-PROJECT-REF.supabase.co', 'project_url');
   select vault.create_secret('${cronSecret}', 'cron_secret');
`)
