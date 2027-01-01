import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isSession, type ISession } from '../session/domain/models/session.model.ts';
import { demoSessionOf, userOf } from '../session/domain/usecases/demo-session.usecase.ts';

const session: ISession = {
    id: 's1',
    user_id: 'clerk',
    username: 'front.desk',
    fullname: { th: 'พนักงานต้อนรับ', en: 'Front desk' },
    roles: ['FRONT_DESK'],
    permissions: ['page:view_guests'],
    conditional_permissions: [],
};

test('a session has every field, its three lists included', () => {
    assert.equal(isSession(session), true);
    for (const field of Object.keys(session)) {
        const without = Object.fromEntries(
            Object.entries(session).filter(([key]) => key !== field),
        );
        assert.equal(isSession(without), false, field);
    }
    assert.equal(isSession({ ...session, fullname: 'Front desk' }), false);
});

test('a list that is not there or not a list of texts is refused, never taken as empty', () => {
    for (const field of ['roles', 'permissions', 'conditional_permissions']) {
        assert.equal(isSession({ ...session, [field]: null }), false, field);
        assert.equal(isSession({ ...session, [field]: 'guest:create' }), false, field);
        assert.equal(isSession({ ...session, [field]: [1] }), false, field);
    }
});

test('the user of the desktop carries what the server resolved', () => {
    const user = userOf(session);
    assert.equal(user.id, 'clerk');
    assert.deepEqual(user.permissions, ['page:view_guests']);
    assert.deepEqual(user.conditional_permissions, []);
    assert.deepEqual(user.roles, ['FRONT_DESK']);
});

test('the demo starts as the chosen user, and as the front desk when the choice is gone', () => {
    const other: ISession = { ...session, id: 's2', username: 'manager' };
    const sessions = [other, session];
    assert.equal(demoSessionOf(sessions, 's2'), other);
    assert.equal(demoSessionOf(sessions, null), session);
    assert.equal(demoSessionOf(sessions, 'gone'), session);
    assert.equal(demoSessionOf([other], null), undefined);
});
