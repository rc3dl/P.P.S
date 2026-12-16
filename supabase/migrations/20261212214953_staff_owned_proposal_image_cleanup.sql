-- Proposal image cleanup: allow each staff author to remove files from their
-- own proposal folder, while Owner retains global cleanup authority.

begin;

drop policy if exists "Owner can delete proposal images" on storage.objects;

create policy "Staff can delete proposal images in own folder"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'proposal-images'
  and (
    private.has_any_role(array['owner'::public.app_role])
    or (
      (storage.foldername(name))[1] = 'proposals'
      and (storage.foldername(name))[2] = (select auth.uid())::text
      and private.has_any_role(array['owner'::public.app_role, 'coowner'::public.app_role, 'admin'::public.app_role])
    )
  )
);

commit;
