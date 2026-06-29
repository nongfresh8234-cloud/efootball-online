import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildGoogleUsername } from './authHelpers.js';
describe('buildGoogleUsername', () => {
    it('uses the email name and appends a suffix when the username is taken', () => {
        const taken = new Set(['player', 'player1']);
        const username = buildGoogleUsername('Player@gmail.com', (candidate) => taken.has(candidate));
        assert.equal(username, 'player2');
    });
    it('falls back to google user when the email name has no valid characters', () => {
        const username = buildGoogleUsername('++++@gmail.com', () => false);
        assert.equal(username, 'googleuser');
    });
});
