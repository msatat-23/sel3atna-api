import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import dotenv from "dotenv";
import bcrypt from "bcrypt";

dotenv.config({
    path: process.env.NODE_ENV === "development" ? ".env.development" : ".env"
});


const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
}


const adapter = new PrismaPg({ connectionString });

const prisma = new PrismaClient({ adapter });






const seedAdmin = async () => {

    const name = process.env.SEED_ADMIN_NAME;
    const email = process.env.SEED_ADMIN_EMAIL;
    const password = process.env.SEED_ADMIN_PASSWORD;

    if (!name || !email || !password) {
        throw new Error("SEED_ADMIN_NAME and SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set");
    }

    const passwordHash = await bcrypt.hash(password, 10);



    await prisma.admin.create({
        data: {
            name,
            email,
            passwordHash,
            role: "SUPERADMIN"
        }
    });
};

seedAdmin();