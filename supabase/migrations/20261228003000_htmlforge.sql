-- Execute once on the project that hosts the htmlforge edge function.
create schema htmlforge;
revoke all on schema htmlforge from public, anon, authenticated;
grant usage on schema htmlforge to service_role;
create table htmlforge.documents(
 id uuid primary key, read_hash text not null, edit_hash text not null,
 revision integer not null default 1, payload text not null check(octet_length(payload) between 40 and 4200000),
 changed timestamptz not null default now(), expires timestamptz not null default (now()+interval '30 days')
);
create table htmlforge.limits(
 bucket text primary key, hits integer not null default 1, started timestamptz not null default now()
);
alter table htmlforge.documents enable row level security;
alter table htmlforge.limits enable row level security;
revoke all on all tables in schema htmlforge from public, anon, authenticated;
grant select,insert,update,delete on all tables in schema htmlforge to service_role;
create function public.htmlforge_store(op text, doc uuid, reader text, editor text, data text, rev int, client text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare d htmlforge.documents%rowtype; n int; bytes bigint; b text;
begin
 if op not in ('load','save','create','delete') or reader is null or length(reader)<>64 or client is null then return '{"status":400}'; end if;
 b := client || case when op='create' then '_new' when op='load' then '_read' else '_write' end;
 insert into htmlforge.limits as l(bucket) values (b)
 on conflict(bucket) do update set hits=case when l.started<now()-interval '1 hour' then 1 else l.hits+1 end,
 started=case when l.started<now()-interval '1 hour' then now() else l.started end returning hits into n;
 if n > (case when op='create' then 24 when op='load' then 360 else 180 end) then return '{"status":429}'; end if;
 if op='load' then
   select * into d from htmlforge.documents where id=doc and read_hash=reader and expires>now();
   if not found or (editor is not null and editor is distinct from d.edit_hash) then return '{"status":404}'; end if;
   return jsonb_build_object('status',200,'revision',d.revision,'payload',d.payload,'expires',d.expires);
 end if;
 if editor is null or length(editor)<>64 or editor=reader then return '{"status":403}'; end if;
 perform pg_advisory_xact_lock(77801432207);
 delete from htmlforge.documents where expires <= now();
 delete from htmlforge.limits where bucket in (select bucket from htmlforge.limits where started < now()-interval '1 day' for update skip locked);
 if op='create' then
   if exists(select 1 from htmlforge.documents where id=doc) then return '{"status":409}'; end if;
 else
   select * into d from htmlforge.documents where id=doc and read_hash=reader and edit_hash=editor for update;
   if not found then return '{"status":404}'; end if;
   if rev is distinct from d.revision then return '{"status":409}'; end if;
   if op='delete' then delete from htmlforge.documents where id=doc; return '{"status":200}'; end if;
 end if;
 select coalesce(sum(octet_length(payload)),0), count(*) into bytes,n from htmlforge.documents where id<>doc;
 if bytes+octet_length(data)>100000000 or n>=1000 then return '{"status":507}'; end if;
 if op='create' then
   insert into htmlforge.documents(id,read_hash,edit_hash,payload) values(doc,reader,editor,data) returning * into d;
 else
   update htmlforge.documents set payload=data,revision=revision+1, changed=now(), expires=now()+interval '30 days'
   where id=doc returning * into d;
 end if;
 return jsonb_build_object('status',200,'revision',d.revision,'expires',d.expires);
end $$;
revoke all on function public.htmlforge_store(text,uuid,text,text,text,int,text) from public,anon,authenticated;
grant execute on function public.htmlforge_store(text,uuid,text,text,text,int,text) to service_role;
