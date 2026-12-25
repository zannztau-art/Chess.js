import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_APP_SETTINGS,
  isUserAdmin,
  PRIMARY_ADMIN_UID,
  sanitizeAnnouncementText,
  sanitizeAppSettings,
  sanitizeUserRole,
} from './adminService';

test('PRIMARY_ADMIN_UID matches the designated admin UID and always grants admin', () => {
  assert.equal(PRIMARY_ADMIN_UID, 'B9cOUUG340fqG3vxmTpfmrOL8292');
  assert.equal(isUserAdmin(PRIMARY_ADMIN_UID, 'user'), true);
  assert.equal(isUserAdmin(PRIMARY_ADMIN_UID, undefined), true);
  assert.equal(isUserAdmin('other-user-uid', 'admin'), true);
  assert.equal(isUserAdmin('other-user-uid', 'user'), false);
  assert.equal(isUserAdmin('other-user-uid', undefined), false);
  assert.equal(isUserAdmin(null, 'admin'), false);
  assert.equal(isUserAdmin('', 'admin'), false);
});

test('sanitizeUserRole defaults safely to user', () => {
  assert.equal(sanitizeUserRole('admin'), 'admin');
  assert.equal(sanitizeUserRole('user'), 'user');
  assert.equal(sanitizeUserRole('superadmin'), 'user');
  assert.equal(sanitizeUserRole(null), 'user');
});

test('sanitizeAppSettings clamps ELO bounds and trims announcement text', () => {
  const defaults = sanitizeAppSettings(null);
  assert.deepEqual(defaults, DEFAULT_APP_SETTINGS);

  const clampedHigh = sanitizeAppSettings({
    announcementEnabled: true,
    announcementText: '  ' + 'A'.repeat(400),
    maintenanceMode: 1,
    defaultInitialElo: 9999,
  });
  assert.equal(clampedHigh.announcementEnabled, true);
  assert.equal(clampedHigh.announcementText.length, 280);
  assert.equal(clampedHigh.maintenanceMode, true);
  assert.equal(clampedHigh.defaultInitialElo, 3500);

  const clampedLow = sanitizeAppSettings({
    defaultInitialElo: 12,
    announcementText: 'Halo\r\ndunia',
  });
  assert.equal(clampedLow.defaultInitialElo, 100);
  assert.equal(clampedLow.announcementText, 'Halo\ndunia');
  assert.equal(sanitizeAnnouncementText(12345), '');
});
