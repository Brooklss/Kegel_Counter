// Generates the keys needed for push reminders and prints exactly where each goes.
//   npm run gen:vapid
import { randomBytes } from 'node:crypto'
import { generateVAPIDKeys } from 'web-push'

const { publicKey, privateKey } = generateVAPIDKeys()
const cronSecret = randomBytes(24).toString('base64url')
// Filled in from .env.local when present, so the printed commands are ready to paste.
const projectUrl = process.env.VITE_SUPABASE_URL || 'https://YOUR-PROJECT-REF.supabase.co'
const ref = projectUrl.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1]
const refFlag = ref && ref !== 'YOUR-PROJECT-REF' ? ` --project-ref ${ref}` : ''
const subject = process.env.VAPID_SUBJECT || 'mailto:you@example.com'

console.log(`
Push reminder keys generated. Keep the private values secret.

1) Add this line to .env.local (and to your hosting provider's environment variables):

   VITE_VAPID_PUBLIC_KEY=${publicKey}

2) Give the reminder function its secrets (VAPID_SUBJECT is a mailto: or https: contact for push services):

   npx supabase secrets set${refFlag} VAPID_PUBLIC_KEY=${publicKey} VAPID_PRIVATE_KEY=${privateKey} VAPID_SUBJECT=${subject} CRON_SECRET=${cronSecret}

   then deploy the function:

   npx supabase functions deploy send-reminders${refFlag}

3) Let the 5-minute scheduler call the function. In Supabase → SQL Editor, run:

   select vault.create_secret('${projectUrl}', 'project_url');
   select vault.create_secret('${cronSecret}', 'cron_secret');
`)
