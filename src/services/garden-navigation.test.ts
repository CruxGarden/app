import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LocalGraphRuntime } from '@cruxgarden/local-api';
import { gardenLocation, resolveWorkspaceDestination } from './garden-navigation';
import { cruxPath, gardenPath } from '@/stores/gardenContext';

const navigate = vi.hoisted(() => vi.fn());
vi.mock('./sqlite/client', () => ({ getSqliteClient: () => ({ gardenMembership: { navigate } }) }));
let owner: LocalGraphRuntime,
  dir: string,
  home: string,
  music: string,
  studio: string,
  song: string;
const identity = { authorId: randomUUID(), homeId: randomUUID() };
const create = (title: string, gardenId?: string, kind: 'garden' | 'page' = 'garden') =>
  owner.createCrux({ ...identity, title, gardenId, kind, slug: randomUUID() });
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'garden-route-'));
  owner = await LocalGraphRuntime.create(join(dir, 'test.db'));
  navigate.mockReset().mockImplementation((input) => owner.navigateGarden({ ...input, limit: 0 }));
  home = (await owner.enterLocalGarden()).id;
  music = await create('Music', home);
  studio = await create('Studio', music);
  song = await create('Song', music, 'page');
});
afterEach(async () => {
  await owner.close();
  await rm(dir, { recursive: true, force: true });
});

it('reads a complete location with one owner command', async () => {
  expect((await gardenLocation(studio)).chain.map((c) => c.id)).toEqual([home, music, studio]);
  expect(navigate).toHaveBeenCalledTimes(1);
});
it('retries against current data after an interrupted read', async () => {
  navigate.mockRejectedValueOnce(new Error('Connection interrupted'));
  await expect(gardenLocation(studio)).rejects.toThrow('Connection interrupted');
  await owner.updateCrux(music, { title: 'Sound' });
  expect((await gardenLocation(studio)).chain[1]?.title).toBe('Sound');
});
it('opens a Garden on its own Home and formats shallow routes', async () => {
  expect(await resolveWorkspaceDestination(home, studio)).toMatchObject({
    status: 'ready',
    garden: { id: studio },
    cruxId: null,
  });
  expect(gardenPath(studio)).toBe('/home?garden=' + studio);
  expect(cruxPath({ id: song, kind: 'page' }, studio)).toBe('/c/' + song + '?garden=' + studio);
});
it('corrects stale context and leaves an unplaced item alone', async () => {
  await owner.moveGardenMember({
    ...identity,
    gardenId: studio,
    memberId: song,
    expectedParents: [music],
  });
  expect(await resolveWorkspaceDestination(music, song)).toMatchObject({
    status: 'ready',
    garden: { id: studio },
    cruxId: song,
  });
  await owner.removeGardenMember(studio, song);
  expect(await resolveWorkspaceDestination(studio, song)).toMatchObject({
    status: 'unplaced',
    crux: { id: song },
  });
  expect(await owner.gardenParents(song)).toEqual([]);
});
async function extraParent(id: string, parent: string) {
  await owner.run(
    "INSERT INTO dimensions(id,source_id,target_id,type,kind,author_id,home_id,created,updated) VALUES(?,?,?,'garden','membership',?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)",
    [randomUUID(), parent, id, identity.authorId, identity.homeId],
  );
}
it('offers ambiguous locations and honors an explicit selection', async () => {
  await extraParent(song, studio);
  expect(await resolveWorkspaceDestination(home, song)).toMatchObject({ status: 'choose' });
  expect(await resolveWorkspaceDestination(studio, song)).toMatchObject({ garden: { id: studio } });
  await extraParent(studio, home);
  expect((await gardenLocation(studio)).containers).toHaveLength(2);
});
it('refuses cycles, missing ancestors, missing destinations and direct snapshots', async () => {
  await extraParent(home, studio);
  await expect(gardenLocation(studio)).rejects.toThrow('cycle');
  await owner.run("UPDATE cruxes SET deleted='yes' WHERE id=?", [music]);
  await expect(gardenLocation(studio)).rejects.toThrow('no longer available');
  await expect(resolveWorkspaceDestination(home, randomUUID())).rejects.toThrow(
    'no longer available',
  );
  await owner.run("UPDATE cruxes SET kind='snapshot' WHERE id=?", [song]);
  await expect(resolveWorkspaceDestination(home, song)).rejects.toThrow('Growth');
});
