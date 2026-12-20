-- =========================================================
-- Lumora AI - Backend Phase 1
-- Authentication profiles, guardians, pairing and consent
--
-- Scope:
-- - Supabase Auth profile records
-- - User and guardian profiles
-- - One-time guardian pairing
-- - Explicit consent
-- - Row-Level Security
--
-- Excluded:
-- - AI
-- - OCR
-- - Object recognition
-- - Medicine recognition
-- - Currency recognition
-- - GPS/navigation
-- - SOS delivery
-- - Notifications
-- - Mobile application
-- =========================================================

create extension if not exists "pgcrypto";

-- =========================================================
-- 1. ENUM TYPES
-- =========================================================

create type public.account_type as enum (
  'user',
  'guardian'
);

create type public.pairing_request_status as enum (
  'pending',
  'accepted',
  'expired',
  'cancelled'
);

create type public.relationship_status as enum (
  'pending',
  'active',
  'revoked'
);

create type public.consent_status as enum (
  'active',
  'revoked'
);

-- =========================================================
-- 2. COMMON UPDATED_AT FUNCTION
-- =========================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public, extensions
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =========================================================
-- 3. PROFILES
-- =========================================================

create table public.profiles (
  id uuid primary key
    references auth.users(id)
    on delete cascade,

  full_name text not null
    check (
      char_length(trim(full_name)) > 0
      and char_length(full_name) <= 200
    ),

  account_type public.account_type not null default 'user',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_account_type_idx
on public.profiles(account_type);

create trigger profiles_set_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

create or replace function public.prevent_profile_account_type_change()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public, extensions
as $$
begin
  if old.account_type is distinct from new.account_type then
    raise exception 'Account type cannot be changed after registration';
  end if;

  return new;
end;
$$;

create trigger profiles_prevent_account_type_change
before update on public.profiles
for each row
execute function public.prevent_profile_account_type_change();

-- =========================================================
-- 4. GUARDIANS
-- =========================================================

create table public.guardians (
  profile_id uuid primary key
    references public.profiles(id)
    on delete cascade,

  relationship_label text
    check (
      relationship_label is null
      or char_length(relationship_label) <= 100
    ),

  created_at timestamptz not null default now()
);

create or replace function public.validate_guardian_profile()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
begin
  if not exists (
    select 1
    from public.profiles
    where public.profiles.id = new.profile_id
      and public.profiles.account_type = 'guardian'
  ) then
    raise exception 'Guardian record requires a guardian profile';
  end if;

  return new;
end;
$$;

create trigger guardians_validate_profile
before insert or update on public.guardians
for each row
execute function public.validate_guardian_profile();

-- =========================================================
-- 5. GUARDIAN RELATIONSHIPS
-- =========================================================

create table public.guardian_relationships (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null
    references public.profiles(id)
    on delete cascade,

  guardian_id uuid not null
    references public.guardians(profile_id)
    on delete cascade,

  status public.relationship_status not null default 'pending',

  created_at timestamptz not null default now(),
  activated_at timestamptz,
  revoked_at timestamptz,

  constraint guardian_relationships_different_people
    check (user_id <> guardian_id),

  constraint guardian_relationships_activation_time
    check (
      (
        status = 'active'
        and activated_at is not null
      )
      or status <> 'active'
    ),

  constraint guardian_relationships_revocation_time
    check (
      (
        status = 'revoked'
        and revoked_at is not null
      )
      or status <> 'revoked'
    )
);

create unique index guardian_relationships_unique_open_pair
on public.guardian_relationships(user_id, guardian_id)
where status in ('pending', 'active');

create index guardian_relationships_user_idx
on public.guardian_relationships(user_id);

create index guardian_relationships_guardian_idx
on public.guardian_relationships(guardian_id);

create or replace function public.validate_relationship_participants()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
begin
  if not exists (
    select 1
    from public.profiles
    where public.profiles.id = new.user_id
      and public.profiles.account_type = 'user'
  ) then
    raise exception 'Relationship user_id must belong to a user account';
  end if;

  if not exists (
    select 1
    from public.profiles
    where public.profiles.id = new.guardian_id
      and public.profiles.account_type = 'guardian'
  ) then
    raise exception 'Relationship guardian_id must belong to a guardian account';
  end if;

  if new.user_id = new.guardian_id then
    raise exception 'A user cannot be their own guardian';
  end if;

  return new;
end;
$$;

create trigger relationships_validate_participants
before insert or update on public.guardian_relationships
for each row
execute function public.validate_relationship_participants();

create or replace function public.validate_relationship_status_transition()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public, extensions
as $$
begin
  if old.status = 'revoked'
     and new.status <> 'revoked' then
    raise exception 'Revoked relationships cannot be reactivated';
  end if;

  if old.status = 'active'
     and new.status = 'pending' then
    raise exception 'Active relationships cannot return to pending';
  end if;

  return new;
end;
$$;

create trigger relationships_validate_status_transition
before update on public.guardian_relationships
for each row
execute function public.validate_relationship_status_transition();

-- =========================================================
-- 6. PAIRING REQUESTS
-- =========================================================

create table public.pairing_requests (
  id uuid primary key default gen_random_uuid(),

  created_by uuid not null
    references public.profiles(id)
    on delete cascade,

  -- SHA-256 digest of the pairing code.
  -- Plaintext pairing codes are never stored.
  code_hash bytea not null,

  expires_at timestamptz not null,

  accepted_by uuid
    references public.profiles(id)
    on delete set null,

  accepted_at timestamptz,

  status public.pairing_request_status not null default 'pending',

  created_at timestamptz not null default now(),

  constraint pairing_requests_expiry_in_future
    check (expires_at > created_at),

  constraint pairing_requests_acceptance_fields
    check (
      (
        status = 'accepted'
        and accepted_by is not null
        and accepted_at is not null
      )
      or status <> 'accepted'
    )
);

create index pairing_requests_created_by_idx
on public.pairing_requests(created_by);

create index pairing_requests_status_expiry_idx
on public.pairing_requests(status, expires_at);

create unique index pairing_requests_one_pending_per_user
on public.pairing_requests(created_by)
where status = 'pending';

create or replace function public.validate_pairing_request()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
begin
  if not exists (
    select 1
    from public.profiles
    where public.profiles.id = new.created_by
      and public.profiles.account_type = 'user'
  ) then
    raise exception 'Only user accounts can create pairing requests';
  end if;

  if new.accepted_by is not null
     and not exists (
       select 1
       from public.profiles
       where public.profiles.id = new.accepted_by
         and public.profiles.account_type = 'guardian'
     ) then
    raise exception 'Only guardian accounts can accept pairing requests';
  end if;

  if new.accepted_by is not null
     and new.accepted_by = new.created_by then
    raise exception 'A user cannot accept their own pairing request';
  end if;

  return new;
end;
$$;

create trigger pairing_requests_validate
before insert or update on public.pairing_requests
for each row
execute function public.validate_pairing_request();

create or replace function public.validate_pairing_status_transition()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public, extensions
as $$
begin
  if old.status <> 'pending'
     and new.status <> old.status then
    raise exception 'Consumed pairing requests cannot change status';
  end if;

  if old.status = 'pending'
     and new.status not in ('pending', 'accepted', 'expired', 'cancelled') then
    raise exception 'Invalid pairing request status transition';
  end if;

  return new;
end;
$$;

create trigger pairing_requests_validate_status_transition
before update on public.pairing_requests
for each row
execute function public.validate_pairing_status_transition();

-- =========================================================
-- 7. CONSENTS
-- =========================================================

create table public.consents (
  id uuid primary key default gen_random_uuid(),

  relationship_id uuid not null unique
    references public.guardian_relationships(id)
    on delete cascade,

  granted_by uuid not null
    references public.profiles(id)
    on delete cascade,

  can_view_profile boolean not null default false,

  -- Explicitly disabled in Phase 1.
  can_view_location boolean not null default false,
  can_view_emergency boolean not null default false,

  status public.consent_status not null default 'active',

  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  updated_at timestamptz not null default now(),

  constraint consents_phase_1_restrictions
    check (
      can_view_location = false
      and can_view_emergency = false
    ),

  constraint consents_revocation_time
    check (
      (
        status = 'revoked'
        and revoked_at is not null
      )
      or status = 'active'
    )
);

create index consents_relationship_idx
on public.consents(relationship_id);

create index consents_granted_by_idx
on public.consents(granted_by);

create trigger consents_set_updated_at
before update on public.consents
for each row
execute function public.set_updated_at();

create or replace function public.validate_consent_status_transition()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public, extensions
as $$
begin
  if old.status = 'revoked'
     and new.status <> 'revoked' then
    raise exception 'Revoked consent cannot be reactivated directly';
  end if;

  return new;
end;
$$;

create trigger consents_validate_status_transition
before update on public.consents
for each row
execute function public.validate_consent_status_transition();

-- =========================================================
-- 8. CONSENT / RELATIONSHIP INVARIANT
-- =========================================================

create or replace function public.validate_consent_relationship()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  related_user_id uuid;
  current_relationship_status public.relationship_status;
begin
  select
    relationship.user_id,
    relationship.status
  into
    related_user_id,
    current_relationship_status
  from public.guardian_relationships as relationship
  where relationship.id = new.relationship_id;

  if related_user_id is null then
    raise exception 'Guardian relationship does not exist';
  end if;

  if new.granted_by <> related_user_id then
    raise exception 'Only the related user can grant consent';
  end if;

  if new.can_view_location = true
     or new.can_view_emergency = true then
    raise exception 'Location and emergency permissions are disabled in Phase 1';
  end if;

  if new.status = 'active'
     and current_relationship_status <> 'active' then
    raise exception 'Active consent requires an active relationship';
  end if;

  return new;
end;
$$;

create trigger consents_validate_relationship
before insert or update on public.consents
for each row
execute function public.validate_consent_relationship();

-- This deferred trigger verifies the final state at transaction commit.
-- It allows approval and revocation functions to update both tables
-- in one transaction while preventing inconsistent committed states.

create or replace function public.assert_relationship_consent_invariant()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  affected_relationship_id uuid;
  relationship_current_status public.relationship_status;
  active_consent_count integer;
begin
  if tg_table_name = 'guardian_relationships' then
    affected_relationship_id :=
      case
        when tg_op = 'DELETE' then old.id
        else new.id
      end;
  else
    affected_relationship_id :=
      case
        when tg_op = 'DELETE' then old.relationship_id
        else new.relationship_id
      end;
  end if;

  select relationship.status
  into relationship_current_status
  from public.guardian_relationships as relationship
  where relationship.id = affected_relationship_id;

  if relationship_current_status is null then
    return null;
  end if;

  select count(*)
  into active_consent_count
  from public.consents as consent
  where consent.relationship_id = affected_relationship_id
    and consent.status = 'active';

  if relationship_current_status = 'pending'
     and active_consent_count <> 0 then
    raise exception 'Pending relationships cannot have active consent';
  end if;

  if relationship_current_status = 'active'
     and active_consent_count <> 1 then
    raise exception 'Active relationships require exactly one active consent';
  end if;

  if relationship_current_status = 'revoked'
     and active_consent_count <> 0 then
    raise exception 'Revoked relationships cannot have active consent';
  end if;

  return null;
end;
$$;

create constraint trigger relationships_consent_invariant
after insert or update or delete on public.guardian_relationships
deferrable initially deferred
for each row
execute function public.assert_relationship_consent_invariant();

create constraint trigger consents_relationship_invariant
after insert or update or delete on public.consents
deferrable initially deferred
for each row
execute function public.assert_relationship_consent_invariant();

-- =========================================================
-- 9. AUTH USER -> PROFILE TRIGGER
-- =========================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  requested_account_type text;
  selected_account_type public.account_type;
  selected_name text;
begin
  requested_account_type :=
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'account_type'), ''),
      'user'
    );

  if requested_account_type not in ('user', 'guardian') then
    raise exception 'Invalid account type';
  end if;

  selected_account_type :=
    requested_account_type::public.account_type;

  selected_name :=
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(
        split_part(coalesce(new.email, ''), '@', 1),
        ''
      ),
      'Lumora user'
    );

  insert into public.profiles (
    id,
    full_name,
    account_type
  )
  values (
    new.id,
    selected_name,
    selected_account_type
  );

  if selected_account_type = 'guardian' then
    insert into public.guardians(profile_id)
    values (new.id);
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

-- =========================================================
-- 10. CREATE PAIRING REQUEST
-- =========================================================

create or replace function public.create_pairing_request()
returns table (
  pairing_request_id uuid,
  pairing_code text,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  current_user_id uuid := auth.uid();
  generated_code text;
  new_request_id uuid;
  request_expiry timestamptz;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1
    from public.profiles
    where public.profiles.id = current_user_id
      and public.profiles.account_type = 'user'
  ) then
    raise exception 'Only user accounts can create pairing requests';
  end if;

  update public.pairing_requests
  set status = 'expired'
  where public.pairing_requests.created_by = current_user_id
    and public.pairing_requests.status = 'pending'
    and public.pairing_requests.expires_at <= now();

  update public.pairing_requests
  set status = 'cancelled'
  where public.pairing_requests.created_by = current_user_id
    and public.pairing_requests.status = 'pending';

  -- 12 hexadecimal characters from 6 random bytes.
  generated_code :=
    upper(encode(extensions.gen_random_bytes(6), 'hex'));

  request_expiry := now() + interval '10 minutes';

  insert into public.pairing_requests (
    created_by,
    code_hash,
    expires_at,
    status
  )
  values (
    current_user_id,
    extensions.digest(generated_code, 'sha256'),
    request_expiry,
    'pending'
  )
  returning id into new_request_id;

  -- The plaintext code is returned once and is never stored.
  return query
  select
    new_request_id,
    generated_code,
    request_expiry;
end;
$$;

-- =========================================================
-- 11. REDEEM PAIRING CODE
-- =========================================================

create or replace function public.redeem_pairing_code(
  p_entered_code text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  current_guardian_id uuid := auth.uid();
  matching_request public.pairing_requests%rowtype;
  new_relationship_id uuid;
begin
  if current_guardian_id is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1
    from public.profiles
    where public.profiles.id = current_guardian_id
      and public.profiles.account_type = 'guardian'
  ) then
    raise exception 'Only guardian accounts can redeem pairing codes';
  end if;

  update public.pairing_requests
  set status = 'expired'
  where public.pairing_requests.status = 'pending'
    and public.pairing_requests.expires_at <= now();

  -- FOR UPDATE serializes concurrent attempts using the same code.
  select pairing_requests.*
  into matching_request
  from public.pairing_requests
  where public.pairing_requests.status = 'pending'
    and public.pairing_requests.expires_at > now()
    and public.pairing_requests.code_hash =
      extensions.digest(
        upper(trim(p_entered_code)),
        'sha256'
      )
    and public.pairing_requests.created_by <> current_guardian_id
  for update;

  if not found then
    raise exception 'Invalid or expired pairing code';
  end if;

  insert into public.guardian_relationships (
    user_id,
    guardian_id,
    status
  )
  values (
    matching_request.created_by,
    current_guardian_id,
    'pending'
  )
  returning id into new_relationship_id;

  update public.pairing_requests
  set
    status = 'accepted',
    accepted_by = current_guardian_id,
    accepted_at = now()
  where public.pairing_requests.id = matching_request.id
    and public.pairing_requests.status = 'pending';

  if not found then
    raise exception 'Pairing code has already been used';
  end if;

  return new_relationship_id;
end;
$$;

-- =========================================================
-- 12. APPROVE GUARDIAN RELATIONSHIP
-- =========================================================

create or replace function public.approve_guardian_relationship(
  p_relationship_id uuid,
  p_allow_profile_access boolean
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  current_user_id uuid := auth.uid();
  relationship_current_status public.relationship_status;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  select relationship.status
  into relationship_current_status
  from public.guardian_relationships as relationship
  where relationship.id = p_relationship_id
    and relationship.user_id = current_user_id
  for update;

  if relationship_current_status is null then
    raise exception 'Relationship not found';
  end if;

  if relationship_current_status <> 'pending' then
    raise exception 'Only pending relationships can be approved';
  end if;

  update public.guardian_relationships
  set
    status = 'active',
    activated_at = now(),
    revoked_at = null
  where public.guardian_relationships.id = p_relationship_id
    and public.guardian_relationships.user_id = current_user_id
    and public.guardian_relationships.status = 'pending';

  if not found then
    raise exception 'Relationship approval failed';
  end if;

  insert into public.consents (
    relationship_id,
    granted_by,
    can_view_profile,
    can_view_location,
    can_view_emergency,
    status
  )
  values (
    p_relationship_id,
    current_user_id,
    p_allow_profile_access,
    false,
    false,
    'active'
  )
  on conflict (relationship_id)
  do update set
    granted_by = excluded.granted_by,
    can_view_profile = excluded.can_view_profile,
    can_view_location = false,
    can_view_emergency = false,
    status = 'active',
    granted_at = now(),
    revoked_at = null;

  -- Explicit postcondition check.
  if not exists (
    select 1
    from public.guardian_relationships as relationship
    join public.consents as consent
      on consent.relationship_id = relationship.id
    where relationship.id = p_relationship_id
      and relationship.user_id = current_user_id
      and relationship.status = 'active'
      and consent.status = 'active'
      and consent.can_view_location = false
      and consent.can_view_emergency = false
  ) then
    raise exception 'Approval invariant could not be established';
  end if;
end;
$$;

-- =========================================================
-- 13. REVOKE GUARDIAN RELATIONSHIP
-- =========================================================

create or replace function public.revoke_guardian_relationship(
  p_relationship_id uuid
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  current_user_id uuid := auth.uid();
  relationship_current_status public.relationship_status;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  select relationship.status
  into relationship_current_status
  from public.guardian_relationships as relationship
  where relationship.id = p_relationship_id
    and relationship.user_id = current_user_id
  for update;

  if relationship_current_status is null then
    raise exception 'Relationship not found';
  end if;

  if relationship_current_status = 'revoked' then
    raise exception 'Relationship is already revoked';
  end if;

  update public.guardian_relationships
  set
    status = 'revoked',
    revoked_at = now()
  where public.guardian_relationships.id = p_relationship_id
    and public.guardian_relationships.user_id = current_user_id
    and public.guardian_relationships.status <> 'revoked';

  if not found then
    raise exception 'Relationship revocation failed';
  end if;

  update public.consents
  set
    status = 'revoked',
    revoked_at = now(),
    can_view_profile = false,
    can_view_location = false,
    can_view_emergency = false
  where public.consents.relationship_id = p_relationship_id
    and public.consents.granted_by = current_user_id
    and public.consents.status <> 'revoked';

  -- Explicit postcondition check.
  if exists (
    select 1
    from public.guardian_relationships as relationship
    join public.consents as consent
      on consent.relationship_id = relationship.id
    where relationship.id = p_relationship_id
      and relationship.status = 'revoked'
      and consent.status = 'active'
  ) then
    raise exception 'Revocation invariant could not be established';
  end if;
end;
$$;

-- =========================================================
-- 14. ENABLE ROW-LEVEL SECURITY
-- =========================================================

alter table public.profiles enable row level security;
alter table public.guardians enable row level security;
alter table public.pairing_requests enable row level security;
alter table public.guardian_relationships enable row level security;
alter table public.consents enable row level security;

-- =========================================================
-- 15. EXPLICIT TABLE PRIVILEGES
-- =========================================================

revoke all on table public.profiles
from public, anon, authenticated;

revoke all on table public.guardians
from public, anon, authenticated;

revoke all on table public.pairing_requests
from public, anon, authenticated;

revoke all on table public.guardian_relationships
from public, anon, authenticated;

revoke all on table public.consents
from public, anon, authenticated;

grant select, update on table public.profiles
to authenticated;

grant select, update on table public.guardians
to authenticated;

grant select on table public.guardian_relationships
to authenticated;

grant select on table public.consents
to authenticated;

-- pairing_requests has no direct table privileges.
-- Pairing requests are operated through controlled functions only.

-- =========================================================
-- 16. PROFILES RLS
-- =========================================================

create policy profiles_select_own_or_authorized
on public.profiles
for select
to authenticated
using (
  profiles.id = auth.uid()

  or exists (
    select 1
    from public.guardian_relationships as relationship
    join public.consents as consent
      on consent.relationship_id = relationship.id
    where relationship.user_id = profiles.id
      and relationship.guardian_id = auth.uid()
      and relationship.status = 'active'
      and consent.status = 'active'
      and consent.can_view_profile = true
  )

  or exists (
    select 1
    from public.guardian_relationships as relationship
    where relationship.user_id = auth.uid()
      and relationship.guardian_id = profiles.id
      and relationship.status = 'pending'
      and profiles.account_type = 'guardian'
  )
);

create policy profiles_update_own
on public.profiles
for update
to authenticated
using (profiles.id = auth.uid())
with check (profiles.id = auth.uid());

-- No direct profile INSERT policy.
-- Profiles are created by handle_new_user().

-- No direct profile DELETE policy.

-- =========================================================
-- 17. GUARDIANS RLS
-- =========================================================

create policy guardians_select_own_or_related
on public.guardians
for select
to authenticated
using (
  guardians.profile_id = auth.uid()

  or exists (
    select 1
    from public.guardian_relationships as relationship
    where relationship.user_id = auth.uid()
      and relationship.guardian_id = guardians.profile_id
      and relationship.status in ('pending', 'active')
  )
);

create policy guardians_update_own
on public.guardians
for update
to authenticated
using (guardians.profile_id = auth.uid())
with check (guardians.profile_id = auth.uid());

-- No direct guardian INSERT policy.
-- Guardian records are created by handle_new_user().

-- No direct guardian DELETE policy.

-- =========================================================
-- 18. PAIRING REQUESTS RLS
-- =========================================================

-- No direct SELECT policy.
-- No direct INSERT policy.
-- No direct UPDATE policy.
-- No direct DELETE policy.
--
-- Pairing requests are operated through:
-- create_pairing_request()
-- redeem_pairing_code()

-- =========================================================
-- 19. RELATIONSHIPS RLS
-- =========================================================

create policy relationships_select_participant
on public.guardian_relationships
for select
to authenticated
using (
  guardian_relationships.user_id = auth.uid()
  or guardian_relationships.guardian_id = auth.uid()
);

-- No direct relationship INSERT policy.
-- Relationships are created by redeem_pairing_code().

-- No direct relationship UPDATE policy.
-- Approval and revocation use controlled functions.

-- No direct relationship DELETE policy.

-- =========================================================
-- 20. CONSENTS RLS
-- =========================================================

create policy consents_select_participant
on public.consents
for select
to authenticated
using (
  exists (
    select 1
    from public.guardian_relationships as relationship
    where relationship.id = consents.relationship_id
      and (
        relationship.user_id = auth.uid()
        or relationship.guardian_id = auth.uid()
      )
  )
);

-- No direct consent INSERT policy.
-- Consent is created by approve_guardian_relationship().

-- No direct consent UPDATE policy.
-- Consent is changed by approve/revoke functions.

-- No direct consent DELETE policy.

-- =========================================================
-- 21. FUNCTION EXECUTION PRIVILEGES
-- =========================================================

revoke all on function public.handle_new_user()
from public, anon, authenticated;

revoke all on function public.validate_guardian_profile()
from public, anon, authenticated;

revoke all on function public.validate_relationship_participants()
from public, anon, authenticated;

revoke all on function public.validate_consent_relationship()
from public, anon, authenticated;

revoke all on function public.assert_relationship_consent_invariant()
from public, anon, authenticated;

revoke all on function public.create_pairing_request()
from public, anon, authenticated;

revoke all on function public.redeem_pairing_code(text)
from public, anon, authenticated;

revoke all on function public.approve_guardian_relationship(uuid, boolean)
from public, anon, authenticated;

revoke all on function public.revoke_guardian_relationship(uuid)
from public, anon, authenticated;

grant execute on function public.create_pairing_request()
to authenticated;

grant execute on function public.redeem_pairing_code(text)
to authenticated;

grant execute on function public.approve_guardian_relationship(uuid, boolean)
to authenticated;

grant execute on function public.revoke_guardian_relationship(uuid)
to authenticated;
