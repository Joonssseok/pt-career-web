// Isolated PostgreSQL: synthetic records only, no credentials or application connection.
import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { PGlite } = await import(pathToFileURL(resolve('../introduction-sql-check/node_modules/@electric-sql/pglite/dist/index.js')).href);
const db = await PGlite.create();
const profile='22222222-2222-4222-8222-222222222222', owner='11111111-1111-4111-8111-111111111111', version='33333333-3333-4333-8333-333333333333';
let checks=0;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++;};
const scalar=async(sql,params=[]) => (await db.query(sql,params)).rows[0]?.v;
const file=async(path)=>readFile(path,'utf8');
try {
 // Reuse the existing synthetic schema and real content/save function migrations.
 const fixture=await file('tests/helpers/check-profile-contact-inquiry-sql.mjs');
 const setup=fixture.slice(fixture.indexOf(' await pg.exec(`create role'),fixture.indexOf(' await pg.query("insert into public.profiles'));
 await new Function('pg','readFile',`return (async()=>{${setup}})()`)(db,readFile);
 await db.exec(`alter table public.profiles add experience_period_visible boolean default false;
 create table public.experiences(profile_id uuid,organization_name text,position text,start_date date,end_date date,is_current boolean,description text,period_visible boolean,owner_visible boolean);
 create or replace function public.profile_version_item_visible(jsonb,text,jsonb) returns boolean language sql immutable as $$select not (coalesce($1,'[]'::jsonb) ? ($2||':'||$3::text))$$;`);
 const contactMigration=(await readdir('supabase/migrations')).find(x=>/^\d+_profile_contact_inquiry.sql$/.test(x));
 await db.exec(await file('supabase/migrations/'+contactMigration));
 await db.exec(await file('supabase/migrations/20261202052034_profile_career_status.sql'));
 const rollback=await file('supabase/rollback/profile_total_experience_visibility.sql');
 await db.exec(rollback.slice(0,rollback.indexOf('drop function')));
 const content={headline:'Test',introduction:'',sections:['experiences'],activities:[]};
 const expert={experiences:[],licenses:[],academic_records:[],educations:[],professions:[],specialties:[],total_experience_years:8};
 await db.query("insert into public.profiles(id,user_id,is_public,owner_visible,verification_status) values($1,$2,true,true,'approved')",[profile,owner]);
 await db.query("insert into public.public_expert_detail(id,experiences,licenses,academic_records,educations,professions,specialties) values($1,'[]','[]','[]','[]','[]','[]')",[profile]);
 await db.query("insert into public.profile_versions(id,owner_id,title,draft_content,published_content,published_expert,published_gallery,profile_id,is_representative) values($1,$2,'Test',$3,$3,$4,'[]',$5,true)",[version,owner,JSON.stringify(content),JSON.stringify(expert),profile]);
 const response=async()=> (await db.query('select * from public.get_representative_profiles(array[$1::uuid])',[profile])).rows[0];
 const rows=()=>scalar('select jsonb_agg(to_jsonb(v)) v from public.profile_versions v');
 const before=await rows(), legacy=await response();
 const aclSQL="select jsonb_object_agg(proname,jsonb_build_object('acl',proacl::text,'definer',prosecdef,'config',proconfig)) v from pg_proc where proname in ('get_representative_profiles','profile_version_content_valid')";
 const acl=await scalar(aclSQL);
 await db.exec(await file('supabase/migrations/20261202132515_profile_total_experience_visibility.sql'));
 eq(await rows(),before); eq(await response(),legacy); eq(await scalar(aclSQL),acl);
 for(const flag of [true,false]) eq(await scalar('select public.profile_version_content_valid($1) v',[JSON.stringify({...content,totalExperiencePublic:flag})]),true);
 for(const flag of [null,1,'true',{},[]]) eq(await scalar('select public.profile_version_content_valid($1) v',[JSON.stringify({...content,totalExperiencePublic:flag})]),false);
 const activity=(id,period)=>({id,category:'경력',title:'기관',period,description:'',learning:'',presentation:{title:true,organizer:false,period:false,description:'hidden'}});
 const jobs=[activity('a','2025.10 ~ 2026.10'),activity('b','2024.01 ~ 2025.05'),activity('c','2022.02 ~ 2023.11')];
 const next={...content,totalExperiencePublic:true,activities:jobs};
 const total=(c,e=expert)=>scalar('select public.profile_version_experience_years($1,$2,$3) v',[profile,JSON.stringify(e),JSON.stringify(c)]);
 eq(await total(next),4); eq(await total({...next,totalExperiencePublic:false}),null);
 eq(await total({...next,excluded:['damoa:a']}),3);
 eq(await total({...next,excluded:jobs.map(x=>'damoa:'+x.id)}),null);
 eq(await total({...next,activities:[{...jobs[0],presentation:{...jobs[0].presentation,title:false}}]}),null);
 for(const period of ['3년','2022 ~ 2025','2024년 1월','2025.1 ~ 2024.1','2024.13 ~ 2025.1','2024.2.30 ~ 현재']) eq(await total({...next,activities:[activity('x',period)]}),null);
 for(const period of ['2020년 1월 ~ 2023년 1월','2020.01 ~ 2023.01','202001~202301','20.01 ~ 23.01']) eq(await total({...next,activities:[activity('x',period)]}),3);
 eq(await total({...next,activities:[activity('x','2019-01-31 ~ 2020-07-01')]}),1);
 // Private legacy dates count only when the selected record remains publicly visible.
 const legacyJob={organization_name:'Legacy employer',position:null,start_date:null,end_date:null,is_current:false,description:null};
 await db.query("insert into public.experiences values($1,'Legacy employer',null,'2020-01-01','2022-01-01',false,null,false,true)",[profile]);
 const legacyExpert={...expert,experiences:[legacyJob]};
 eq(await total({...next,activities:[activity('x','2021.1 ~ 2023.1')]},legacyExpert),3);
 eq(await total({...next,activities:[]},legacyExpert),2);
 eq(await total({...next,activities:[]}),null);
 await db.query('update public.experiences set owner_visible=false where profile_id=$1',[profile]);
 eq(await total({...next,activities:[]},legacyExpert),null);
 await db.query('update public.experiences set owner_visible=true where profile_id=$1',[profile]);
 // Real save RPC persists the flag without rewriting private periods or publishing drafts.
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
 await db.exec('set role authenticated');
 await db.query("select public.save_profile_version($1,'Test',$2)",[version,JSON.stringify(next)]);
 await db.exec('reset role');
 eq((await rows())[0].draft_content,next); eq(await response(),legacy);
 await db.query('update public.profile_versions set published_content=$1 where id=$2',[JSON.stringify(next),version]);
 await db.exec('set role anon'); const published=await response();await db.exec('reset role');
 eq(published.expert.total_experience_years,4);eq(published.content.totalExperiencePublic,true);
 eq(published.content.activities.map(x=>x.period),['','','']);
 eq(published.expert.experiences,[]);
 await db.query('update public.profile_versions set published_content=$1 where id=$2',[JSON.stringify({...next,totalExperiencePublic:false}),version]);
 eq((await response()).expert.total_experience_years,null);
 await db.query('update public.profiles set is_public=false where id=$1',[profile]);eq(await response(),undefined);
 for(const fn of ['profile_experience_range(text,date)','profile_version_experience_years(uuid,jsonb,jsonb)'])
   for(const role of ['anon','authenticated']) eq(await scalar("select has_function_privilege($1,$2,'execute') v",[role,'public.'+fn]),false);
 const finalRows=await rows();await db.exec(rollback);eq(await rows(),finalRows);eq(await scalar(aclSQL),acl);
 console.log(JSON.stringify({checks,isolated:true,save:true,privateDatesRedacted:true,rollback:true}));
} catch(error) { console.error(error.message);process.exitCode=1; } finally {await db.close();}
