import assert from 'node:assert/strict';
import test from 'node:test';
import { createMuseumAuth } from '../src/core/auth.ts';
import {
  detectWingAtPosition,
  isInEntranceProximity,
  isPointWalkable,
  resolveMovement
} from '../src/core/collision.ts';
import {
  exportMuseumConfig,
  parseImportedMuseumConfig
} from '../src/core/storage.ts';
import { createDefaultSlots } from '../src/data/slots.ts';
import { GUIDED_TOUR_STOPS, WING_METADATA } from '../src/data/wings.ts';

test('MuseumAuth rejects manual passcodes without provider and supports demoUnlock + custom provider', async () => {
  const auth = createMuseumAuth();
  assert.equal(auth.isUnlocked(), false);

  const emptyRes = await auth.verifyPasscode('   ');
  assert.equal(emptyRes.ok, false);

  const unconfiguredRes = await auth.verifyPasscode('random-passcode');
  assert.equal(unconfiguredRes.ok, false);
  assert.match(unconfiguredRes.reason ?? '', /Prototype Demo Unlock/i);

  auth.setProvider((code) => code === 'memory-gate-ok');
  const badProviderRes = await auth.verifyPasscode('wrong');
  assert.equal(badProviderRes.ok, false);
  assert.equal(auth.isUnlocked(), false);

  const goodProviderRes = await auth.verifyPasscode('memory-gate-ok');
  assert.equal(goodProviderRes.ok, true);
  assert.equal(auth.isUnlocked(), true);

  auth.lock();
  assert.equal(auth.isUnlocked(), false);

  const demoRes = auth.demoUnlock();
  assert.equal(demoRes.ok, true);
  assert.equal(auth.isUnlocked(), true);
});

test('Spatial collision keeps plaza walkable, blocks vestibule while locked, and allows all 4 wings when unlocked', () => {
  // Spawn plaza point walkable
  assert.equal(isPointWalkable(0, 48, false), true);
  // Vestibule blocked while locked
  assert.equal(isPointWalkable(0, 15, false), false);
  // Vestibule walkable when unlocked
  assert.equal(isPointWalkable(0, 15, true), true);

  // Entrance proximity check
  assert.equal(isInEntranceProximity(0, 20), true);
  assert.equal(isInEntranceProximity(0, 40), false);

  // Wing waypoints are all walkable when unlocked
  assert.equal(
    isPointWalkable(
      WING_METADATA.rotunda.teleportPos[0],
      WING_METADATA.rotunda.teleportPos[2],
      true
    ),
    true
  );
  assert.equal(
    isPointWalkable(
      WING_METADATA.family.teleportPos[0],
      WING_METADATA.family.teleportPos[2],
      true
    ),
    true
  );
  assert.equal(
    isPointWalkable(
      WING_METADATA.love.teleportPos[0],
      WING_METADATA.love.teleportPos[2],
      true
    ),
    true
  );
  assert.equal(
    isPointWalkable(
      WING_METADATA.friends.teleportPos[0],
      WING_METADATA.friends.teleportPos[2],
      true
    ),
    true
  );
  assert.equal(
    isPointWalkable(
      WING_METADATA.journey.teleportPos[0],
      WING_METADATA.journey.teleportPos[2],
      true
    ),
    true
  );

  // Wing detection accuracy
  assert.equal(detectWingAtPosition(0, 48), 'plaza');
  assert.equal(detectWingAtPosition(0, 0), 'rotunda');
  assert.equal(detectWingAtPosition(-35, 0), 'family');
  assert.equal(detectWingAtPosition(-10.5, -30), 'love');
  assert.equal(detectWingAtPosition(14, -30), 'friends');
  assert.equal(detectWingAtPosition(36, 0), 'journey');

  // Curved wall sliding in Wing 2 clamps cleanly inside R=10.95
  const [sx, sz] = resolveMovement(-10.5, -40.5, -10.5, -43.0, true);
  assert.ok(sz > -41.5 && sz <= -40.5);
  assert.equal(sx, -10.5);
});

test('Default 50 ready-to-fill slots contain no stock photos and survive JSON export/import roundtrip', () => {
  const slots = createDefaultSlots();
  const list = Object.values(slots);
  assert.equal(list.length, 50);

  for (const s of list) {
    assert.equal(s.imageDataUrl, null);
    assert.ok(s.slotLabel.startsWith('Slot '));
  }

  slots['F-01'].title = 'Grandparents Anniversary';
  slots['F-01'].date = 'June 1998';
  slots['F-01'].story = 'Afternoon tea under the oak trees.';

  const exported = exportMuseumConfig(slots);
  const freshBase = createDefaultSlots();
  const { slots: rehydrated, updatedCount } = parseImportedMuseumConfig(
    exported,
    freshBase
  );

  assert.equal(updatedCount, 50);
  assert.equal(rehydrated['F-01'].title, 'Grandparents Anniversary');
  assert.equal(rehydrated['F-01'].date, 'June 1998');
  assert.equal(rehydrated['F-01'].story, 'Afternoon tea under the oak trees.');
});

test('Every frame normal points into walkable space and every guided tour stop lands in its expected wing', () => {
  const slots = createDefaultSlots();
  for (const slot of Object.values(slots)) {
    const nx = Math.sin(slot.rotationY);
    const nz = Math.cos(slot.rotationY);
    const viewX = slot.position[0] + nx * 1.9;
    const viewZ = slot.position[2] + nz * 1.9;
    assert.equal(
      isPointWalkable(viewX, viewZ, true),
      true,
      `Frame ${slot.id} viewpoint (${viewX.toFixed(2)}, ${viewZ.toFixed(2)}) is not walkable`
    );
    assert.equal(
      detectWingAtPosition(viewX, viewZ),
      slot.wing,
      `Frame ${slot.id} viewpoint resolved to wrong wing`
    );
  }

  for (const stop of GUIDED_TOUR_STOPS) {
    assert.equal(
      isPointWalkable(stop.pos[0], stop.pos[2], true),
      true,
      `Guided tour stop ${stop.wing} is not walkable`
    );
    assert.equal(detectWingAtPosition(stop.pos[0], stop.pos[2]), stop.wing);
  }
});

test('MuseumAuth SHA-256 hash mode verifies without plaintext secrets', async () => {
  const auth = createMuseumAuth();
  // SHA-256 of "test-museum-pass" computed in test only
  const digestBuf = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode('test-museum-pass')
  );
  const hex = Array.from(new Uint8Array(digestBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  auth.setPasscodeHash(hex);
  const wrong = await auth.verifyPasscode('wrong-pass');
  assert.equal(wrong.ok, false);
  assert.equal(auth.isUnlocked(), false);

  const right = await auth.verifyPasscode('test-museum-pass');
  assert.equal(right.ok, true);
  assert.equal(auth.isUnlocked(), true);
});

