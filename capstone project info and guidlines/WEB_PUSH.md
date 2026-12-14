# Enable real Web Push on Connect

1. Apply `app/supabase/migrations/20261214010000_web_push.sql` in the Supabase SQL Editor (once; back up first).
2. On a trusted computer with Node, from the repository root run `node app/scripts/generate-push-keys.mjs`. Copy the generated values directly into Vercel environment variables for Production, keeping the private key and cron secret secret. Add `VAPID_SUBJECT` with your own contact email in mailto: format. Never commit the values or send them in chat.
3. Merge this branch and redeploy the Vercel app with these environment variables.
4. In Supabase enable pg_net, Cron and Vault. In Vault create secrets named connect_push_url (your deployed HTTPS origin plus /api/push/dispatch) and connect_push_cron_secret (same PUSH_CRON_SECRET as Vercel). Then run:
```sql
select cron.schedule('connect-push-dispatch','* * * * *',$job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='connect_push_url' limit 1),
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='connect_push_cron_secret' limit 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
$job$);
```
Keep the existing connect-event-workflows cron job active. Check push_deliveries status and pg_net HTTP responses during testing. Never expose the Vault secrets.
5. On a supported device, sign in, open Alerts, press Enable device notifications and accept permission. On iPhone/iPad 16.4+, use the installed Home Screen app. Close/minimize Connect and have another account publish an eligible event. Expect a generic Connect alert, typically within the next scheduled minute plus browser delivery latency. Tap it to open the existing privacy-filtered Alerts screen. Test a private event with matching and nonmatching university emails, and sign-out.
 
Push messages contain no event details on the lock screen; the authenticated app reveals only eligible notifications. Device permission and OS settings can suppress delivery. No money or native app store integration is involved.
