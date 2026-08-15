import { faker } from '@faker-js/faker';
import bcrypt from 'bcryptjs';

export const testAdminFixture = {
    testAdmin: async ({ db }, use) => {
        const email    = faker.internet.email({ provider: 'sleepycat.test' }).toLowerCase();
        const password = faker.internet.password({ length: 16 });
        const hash     = await bcrypt.hash(password, 12);

        await db.query(
            "INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'admin')",
            [email, hash]
        );

        await use({ email, password });

        await db.query('DELETE FROM users WHERE email = $1', [email]);
    },
};
