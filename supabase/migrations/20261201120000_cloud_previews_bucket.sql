insert into storage.buckets (id, name, public)
values ('cloud-previews', 'cloud-previews', false)
on conflict (id) do nothing;
