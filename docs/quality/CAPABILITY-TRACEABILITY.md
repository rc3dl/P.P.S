-- P.P.S public table ACL contract.
-- Run only after the ACL migration has been applied to an isolated P.P.S Preview database.
-- This file is not a production migration and must not be executed against production.

begin;

do $test$
declare
  v_role name;
  v_privilege text;
  v_table record;
begin
  for v_role in select unnest(array['anon', 'authenticated']::name[])
  loop
    for v_privilege in
      select unnest(array['TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN']::text[])
    loop
      for v_table in
        select c.oid, n.nspname, c.relname
        from pg_catalog.pg_class c
        join pg_catalog.pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public'
          and c.relkind in ('r', 'p')
      loop
        if has_table_privilege(v_role, v_table.oid, v_privilege) then
          raise exception 'Role % retains % on public table %.%',
            v_role, v_privilege, v_table.nspname, v_table.relname;
        end if;
      end loop;
    end loop;
  end loop;

  if exists (
    select 1
    from pg_catalog.pg_default_acl d
    join pg_catalog.pg_namespace n on n.oid = d.defaclnamespace
    cross join lateral aclexplode(d.defaclacl) acl
    where d.defaclrole = 'postgres'::regrole
      and n.nspname = 'public'
      and d.defaclobjtype = 'r'
      and acl.grantee in ('anon'::regrole, 'authenticated'::regrole)
      and acl.privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN')
  ) then
    raise exception 'Postgres default privileges still grant excess public table capabilities';
  end if;
end;
$test$;

rollback;
