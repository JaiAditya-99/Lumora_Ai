-- Lumora AI Phase 2 support migration
-- Adds persistent accessibility preferences and a safe consent toggle.

alter table public.profiles
add column accessibility_preferences jsonb not null default '{}'::jsonb;

alter table public.profiles
add constraint profiles_accessibility_preferences_object
check (jsonb_typeof(accessibility_preferences) = 'object');

create or replace function public.update_guardian_profile_consent(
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
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1
    from public.guardian_relationships as relationship
    where relationship.id = p_relationship_id
      and relationship.user_id = current_user_id
      and relationship.status = 'active'
  ) then
    raise exception 'Only the related user can update active consent';
  end if;

  if exists (
    select 1
    from public.consents
    where public.consents.relationship_id = p_relationship_id
      and public.consents.granted_by = current_user_id
      and public.consents.status = 'revoked'
  ) then
    -- Re-granting is an explicit user action through this controlled function.
    -- Recreate the row so the Phase 1 revoked-consent transition guard remains intact.
    delete from public.consents
    where public.consents.relationship_id = p_relationship_id
      and public.consents.granted_by = current_user_id;

    insert into public.consents (
      relationship_id, granted_by, can_view_profile,
      can_view_location, can_view_emergency, status
    ) values (
      p_relationship_id, current_user_id, p_allow_profile_access,
      false, false, 'active'
    );
  else
    update public.consents
    set
      can_view_profile = p_allow_profile_access,
      can_view_location = false,
      can_view_emergency = false,
      status = 'active',
      revoked_at = null,
      updated_at = now()
    where public.consents.relationship_id = p_relationship_id
      and public.consents.granted_by = current_user_id
      and public.consents.status = 'active';

    if not found then
      raise exception 'Active consent was not found';
    end if;
  end if;
end;
$$;

revoke all on function public.update_guardian_profile_consent(uuid, boolean)
from public, anon, authenticated;

grant execute on function public.update_guardian_profile_consent(uuid, boolean)
to authenticated;
