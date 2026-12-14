# Event workflows: scheduled processing and notification setup

The first migration (20261214000000_event_workflows.sql) must be installed. The app now reads eligible in-app notifications, including priority for followed universities, and supports following individual published events.

Enable Supabase Cron (pg_cron) in the database dashboard, then run this in SQL Editor as an administrator:

```sql
select cron.schedule(
  'connect-event-workflows',
  '* * * * *',
  'select public.maintain_event_workflows();'
);
```

Check the schedule with `select jobid, jobname, schedule, active from cron.job where jobname = 'connect-event-workflows';`. Check job history with `select status, return_message, start_time from cron.job_run_details where jobid = (select jobid from cron.job where jobname = 'connect-event-workflows') order by start_time desc limit 5;`.

This handles reminders and waitlist offer expiration. In-app alerts require no device permissions. Browser push while Connect is closed is not enabled by this change. Keep real payment integrations disabled.

Verify publication of a new public event from an unrelated account, publication of a private event from matching and nonmatching verified university accounts, event following, cancellation and waitlist offers. Verify the cron runs successfully. The private audience must never receive private event details if not eligible.
