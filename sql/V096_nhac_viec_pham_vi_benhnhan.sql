-- V096: Mở rộng nhac_viec thành hub Việc cần làm (nội bộ + khách hàng)
-- pham_vi = noi_bo | khach_hang; khach_hang bắt buộc gắn BenhNhan

alter table nhac_viec
  add column if not exists pham_vi text not null default 'noi_bo';

alter table nhac_viec
  add column if not exists benhnhan_id integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'nhac_viec_pham_vi_check'
  ) then
    alter table nhac_viec
      add constraint nhac_viec_pham_vi_check
      check (pham_vi in ('noi_bo', 'khach_hang'));
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'nhac_viec_benhnhan_id_fkey'
  ) then
    alter table nhac_viec
      add constraint nhac_viec_benhnhan_id_fkey
      foreign key (benhnhan_id) references "BenhNhan"(id) on delete cascade;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'nhac_viec_pham_vi_bn_check'
  ) then
    alter table nhac_viec
      add constraint nhac_viec_pham_vi_bn_check
      check (
        (pham_vi = 'noi_bo' and benhnhan_id is null)
        or (pham_vi = 'khach_hang' and benhnhan_id is not null)
      );
  end if;
end $$;

create index if not exists idx_nhac_viec_pham_vi
  on nhac_viec(tenant_id, pham_vi);

create index if not exists idx_nhac_viec_benhnhan
  on nhac_viec(tenant_id, benhnhan_id)
  where benhnhan_id is not null;
