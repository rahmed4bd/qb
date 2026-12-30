/**
 * আগের সংস্করণের ডেটাবেজকে নতুন গঠনে আনে: প্রশ্নের ভেতরে লেখা টপিক ও সাব-টপিক চলে যায়
 * আলাদা topics টেবিলে। যতবারই চলুক, কাজ একবারই হয়। কোনো প্রশ্ন মোছে না।
 */
export const UPGRADE_SQL = `
do $upgrade$
begin
  if to_regclass('public.topics') is null then
    create table "topics" (
      "id" serial primary key not null,
      "subject_id" integer not null,
      "parent_id" integer,
      "name" text not null,
      "sort_order" integer default 0 not null
    );
    alter table "topics" add constraint "topics_subject_id_subjects_id_fk"
      foreign key ("subject_id") references "public"."subjects"("id") on delete cascade on update no action;
    alter table "topics" add constraint "topics_parent_id_topics_id_fk"
      foreign key ("parent_id") references "public"."topics"("id") on delete cascade on update no action;
    create unique index "topics_root_name_idx" on "topics" using btree ("subject_id","name")
      where "topics"."parent_id" is null;
    create unique index "topics_child_name_idx" on "topics" using btree ("parent_id","name")
      where "topics"."parent_id" is not null;

    alter table "questions" add column "topic_id" integer;
    alter table "questions" add constraint "questions_topic_id_topics_id_fk"
      foreign key ("topic_id") references "public"."topics"("id") on delete set null on update no action;
    create index "questions_topic_idx" on "questions" using btree ("topic_id");

    alter table "questions" add column if not exists "sub_topic" text not null default '';
    update "questions" set "topic" = "sub_topic", "sub_topic" = ''
      where "topic" = '' and "sub_topic" <> '';

    insert into "topics" ("subject_id", "name", "sort_order")
      select "subject_id", "topic", min("id") from "questions" where "topic" <> '' group by 1, 2;
    insert into "topics" ("subject_id", "parent_id", "name", "sort_order")
      select q."subject_id", t."id", q."sub_topic", min(q."id")
      from "questions" q
      join "topics" t on t."subject_id" = q."subject_id" and t."parent_id" is null and t."name" = q."topic"
      where q."sub_topic" <> ''
      group by 1, 2, 3;

    update "questions" q set "topic_id" = t."id"
      from "topics" t
      where t."subject_id" = q."subject_id" and t."parent_id" is null and t."name" = q."topic";
    update "questions" q set "topic_id" = s."id"
      from "topics" s join "topics" t on t."id" = s."parent_id"
      where s."subject_id" = q."subject_id" and t."name" = q."topic"
        and s."name" = q."sub_topic" and q."sub_topic" <> '';

    alter table "questions" drop column "topic", drop column "sub_topic";

    -- আগের সংস্করণের একটি নমুনা প্রশ্নে ভুল ব্যাখ্যা ও যাচাই না করা পরীক্ষার নাম ছিল
    update "questions" set
      "source" = '',
      "year" = null,
      "options" = '["সইত্য","সত্যি","সতী","সইতি"]'::jsonb,
      "explanation" = 'পরের ই-কার আগে উচ্চারিত হলে, কিংবা যুক্ত ব্যঞ্জনধ্বনির আগে ই-কার বা উ-কার উচ্চারিত হলে তাকে অপিনিহিতি বলে। যেমন: সত্য > সইত্য, আজি > আইজ, সাধু > সাউধ, বাক্য > বাইক্য। ‘সত্যি’ অন্ত্যস্বরাগমের উদাহরণ।'
      where "is_sample" and "source" like '৩৯তম বিসিএস (প্রিলি), বাংলা-ধ্বনিতত্ত্ব: ২০১৯;%';
  end if;

  if to_regclass('public.sources') is null then
    create table "sources" (
      "id" serial primary key not null,
      "name" text not null,
      "url" text not null,
      "kind" text not null,
      "export_url" text not null,
      "subject_id" integer,
      "category_id" integer,
      "last_sync_at" timestamp with time zone,
      "last_count" integer default 0 not null,
      "created_at" timestamp with time zone default now() not null
    );
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'sources' and column_name = 'topic_id'
  ) then
    alter table "sources" add column "topic_id" integer;
    alter table "sources" alter column "subject_id" drop not null;
    alter table "sources" alter column "category_id" drop not null;
    alter table "sources" drop constraint if exists "sources_subject_id_subjects_id_fk";
    alter table "sources" drop constraint if exists "sources_category_id_categories_id_fk";
    alter table "sources" add constraint "sources_subject_id_subjects_id_fk"
      foreign key ("subject_id") references "public"."subjects"("id") on delete set null on update no action;
    alter table "sources" add constraint "sources_topic_id_topics_id_fk"
      foreign key ("topic_id") references "public"."topics"("id") on delete set null on update no action;
    alter table "sources" add constraint "sources_category_id_categories_id_fk"
      foreign key ("category_id") references "public"."categories"("id") on delete set null on update no action;
  end if;

  if to_regclass('public.app_seeds') is null then
    create table "app_seeds" (
      "key" text primary key not null,
      "created_at" timestamp with time zone default now() not null
    );
  end if;

  if to_regclass('public.papers') is null then
    create table "papers" (
      "id" serial primary key not null,
      "bank" text not null,
      "title" text not null,
      "instructions" text default '' not null,
      "year" integer,
      "minutes" integer default 45 not null,
      "negative_mark" double precision default 0.25 not null,
      "category_id" integer,
      "created_at" timestamp with time zone default now() not null,
      constraint "papers_title_unique" unique("title")
    );
    alter table "papers" add constraint "papers_category_id_categories_id_fk"
      foreign key ("category_id") references "public"."categories"("id") on delete set null on update no action;
    create table "paper_questions" (
      "paper_id" integer not null,
      "question_id" integer not null,
      "section" text default '' not null,
      "position" integer not null,
      "marks" double precision default 1 not null,
      constraint "paper_questions_paper_id_question_id_pk" primary key("paper_id","question_id")
    );
    alter table "paper_questions" add constraint "paper_questions_paper_id_papers_id_fk"
      foreign key ("paper_id") references "public"."papers"("id") on delete cascade on update no action;
    alter table "paper_questions" add constraint "paper_questions_question_id_questions_id_fk"
      foreign key ("question_id") references "public"."questions"("id") on delete cascade on update no action;
    create index "paper_questions_question_idx" on "paper_questions" using btree ("question_id");
  end if;

  -- অধ্যায়-নোট (chapter_notes)
  if to_regclass('public.chapter_notes') is null then
    create table "chapter_notes" (
      "id" serial primary key not null,
      "subject_id" integer not null,
      "topic_id" integer,
      "title" text not null,
      "content" text not null,
      "published" boolean default true not null,
      "created_at" timestamp with time zone default now() not null,
      "updated_at" timestamp with time zone default now() not null
    );
    alter table "chapter_notes" add constraint "chapter_notes_subject_id_subjects_id_fk"
      foreign key ("subject_id") references "public"."subjects"("id") on delete cascade on update no action;
    alter table "chapter_notes" add constraint "chapter_notes_topic_id_topics_id_fk"
      foreign key ("topic_id") references "public"."topics"("id") on delete cascade on update no action;
    create unique index "notes_topic_id_idx" on "chapter_notes" using btree ("topic_id");
    create unique index "notes_subject_id_idx" on "chapter_notes" using btree ("subject_id")
      where "chapter_notes"."topic_id" is null;
  end if;
  -- AI-সত্যায়ন ও অ্যাডমিন-নোটিফিকেশন (পুরোনো ডেটাবেজেও টেবিল নিশ্চিত করা)
  if to_regclass('public.question_checks') is null then
    create table "question_checks" (
      "id" serial primary key not null,
      "question_id" integer not null,
      "verdict" text not null,
      "ai_answer" text default '' not null,
      "reason" text default '' not null,
      "sources" jsonb default '[]'::jsonb not null,
      "provider" text default '' not null,
      "model" text default '' not null,
      "searched" boolean default false not null,
      "explanation_ok" boolean default true not null,
      "resolved" boolean default false not null,
      "created_at" timestamp with time zone default now() not null
    );
    alter table "question_checks" add constraint "question_checks_question_id_questions_id_fk"
      foreign key ("question_id") references "public"."questions"("id") on delete cascade on update no action;
    create index "question_checks_question_idx" on "question_checks" using btree ("question_id");
    create index "question_checks_created_idx" on "question_checks" using btree ("created_at");
  end if;

  -- পূর্ণ-অডিট-কলাম (পুরোনো question_checks টেবিলেও)
  alter table "question_checks" add column if not exists "authenticity" text default 'uncertain' not null;
  alter table "question_checks" add column if not exists "authenticity_note" text default '' not null;
  alter table "question_checks" add column if not exists "issues" jsonb default '[]'::jsonb not null;
  alter table "question_checks" add column if not exists "ai_explanation" text default '' not null;

  if to_regclass('public.admin_notifications') is null then
    create table "admin_notifications" (
      "id" serial primary key not null,
      "kind" text default 'verify_mismatch' not null,
      "title" text not null,
      "body" text default '' not null,
      "link" text default '' not null,
      "read" boolean default false not null,
      "created_at" timestamp with time zone default now() not null
    );
  end if;
end
$upgrade$;
`;
