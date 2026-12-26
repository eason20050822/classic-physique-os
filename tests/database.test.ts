import { beforeAll, afterAll, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const a = '00000000-0000-4000-8000-000000000001'
const b = '00000000-0000-4000-8000-000000000002'
let db: PGlite
const script = readFileSync('supabase/schema.sql', 'utf8')
const login = async (user: string) => {
  await db.exec('reset role')
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user])
  await db.exec('set role authenticated')
}
const write = async (rev: number, name: string) => {
  const result = await db.query<{ revision: number }>(
    'select public.forma_save($1::bigint,$2::jsonb) as revision',
    [rev, JSON.stringify({ version: 1, person: { name }, days: [] })],
  )
  return Number(result.rows[0].revision)
}
describe.sequential('内存 PostgreSQL 执行原始 Supabase 脚本', () => {
  beforeAll(async () => {
    db = new PGlite()
    await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    grant usage on schema auth to authenticated,anon;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    insert into auth.users(id) values ('${a}'),('${b}');
    create publication supabase_realtime;
  `)
    await db.exec(script)
    await db.exec(script)
  }, 30000)
  afterAll(async () => {
    await db.close()
  }, 15000)
  it('重复安装后只对外发布轻量版本表', async () => {
    const res = await db.query(
      "select tablename from pg_publication_tables where pubname='supabase_realtime'",
    )
    expect(res.rows).toEqual([{ tablename: 'forma_revisions' }])
  })
  it('首写与陈旧版本互斥', async () => {
    await login(a)
    expect(await write(0, '档案甲')).toBe(1)
    expect(await write(0, '重复创建')).toBe(0)
    expect(await write(1, '档案甲新版')).toBe(2)
    expect(await write(1, '过时记录')).toBe(0)
    expect((await db.query("select payload->'person'->>'name' as name from forma_profiles")).rows).toEqual([
      { name: '档案甲新版' },
    ])
    expect((await db.query('select revision::integer from forma_revisions')).rows).toEqual([{ revision: 2 }])
  })
  it('用户乙不可读甲的内容和版本，无法直接改写记录', async () => {
    await login(b)
    expect((await db.query('select * from forma_profiles')).rows).toHaveLength(0)
    expect((await db.query('select * from forma_revisions')).rows).toHaveLength(0)
    expect(await write(2, '陈旧')).toBe(0)
    expect(await write(0, '档案乙')).toBe(1)
    expect((await db.query('select owner_id from forma_profiles')).rows).toEqual([{ owner_id: b }])
    await expect(db.exec('update forma_profiles set revision=100')).rejects.toThrow(/permission denied/)
    await expect(db.exec('delete from forma_revisions')).rejects.toThrow(/permission denied/)
  })
  it('服务端拒绝误传照片，空照片对象可以同步且被拒写入不改变版本', async () => {
    await login(a)
    const submit = (photos: Record<string, string>) =>
      db.query<{ rev: number }>('select public.forma_save(2,$1::jsonb)::integer as rev', [
        JSON.stringify({ version: 1, person: { name: '档案甲新版' }, days: [{}, { checkIn: { photos } }] }),
      ])
    await expect(submit({ front: 'device-image' })).rejects.toThrow(/device-only/)
    expect((await db.query('select revision::integer from forma_revisions')).rows).toEqual([{ revision: 2 }])
    expect((await submit({})).rows[0].rev).toBe(3)
  })
  it('匿名角色和无有效身份的请求均被拒绝', async () => {
    await login('')
    await expect(write(0, '未登录')).rejects.toThrow(/Login required/)
    await db.exec('reset role; set role anon')
    await expect(write(0, '访客')).rejects.toThrow(/permission denied/)
    await expect(db.exec('select * from forma_profiles')).rejects.toThrow(/permission denied/)
  })
})
