-- 0005_purchase_transaction_log.sql — record paid demo orders in transaction_log (AC-7.3, AC-16.1)
-- Clients have no INSERT privilege/policy on transaction_log, so the append is done
-- by a security-definer trigger owned by the migration runner with a pinned search path.

create or replace function public.log_purchase_transaction()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.transaction_log (
    user_id,
    type,
    subject,
    amount,
    currency_code,
    meta
  ) values (
    new.user_id,
    'purchase',
    new.spread_key,
    new.amount,
    new.currency_code,
    jsonb_build_object(
      'order_id', new.id,
      'spread_key', new.spread_key,
      'idempotency_key', new.idempotency_key
    )
  );
  return new;
end;
$$;

drop trigger if exists log_purchase_transaction on public.orders;

create trigger log_purchase_transaction
  after insert on public.orders
  for each row
  when (new.status = 'paid')
  execute function public.log_purchase_transaction();

revoke all on function public.log_purchase_transaction() from public, anon, authenticated;
