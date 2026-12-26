import Joi from "joi";


export const envValidation = Joi.object({
    "PORT": Joi.number().port().default(3000),
    "DATABASE_URL": Joi.string().required(),
    "SEED_ADMIN_NAME": Joi.string().default("Muhammad Msatat"),
    "SEED_ADMIN_EMAIL": Joi.string().email().default("muhammad23.2026@gmail.com"),
    "SEED_ADMIN_PASSWORD": Joi.string().default("Mm123456"),
    "SESSION_MAX_AGE_DAYS": Joi.number().default(7),
    "SESSION_SECRET": Joi.string().min(32).required(),
    "SWAGGER_EMAIL": Joi.string().email().required(),
    "SWAGGER_PASSWORD": Joi.string().min(8).required(),
    "MAIL_HOST": Joi.string().default("smtp-relay.brevo.com"),
    "MAIL_PORT": Joi.number().port().default(587),
    "MAIL_USER": Joi.string().email().required(),
    "MAIL_PASS": Joi.string().required(),
    "MAIL_FROM": Joi.string().email().required(),
    "MAIL_FROM_NAME": Joi.string().default("SEL3ATNA"),
    "OTP_SECRET": Joi.string().min(32).required(),
    "REDIS_URL": Joi.string().uri({ scheme: ["redis", "rediss"] }).required(),
    "CORS_ORIGINS": Joi.string().pattern(/^https?:\/\/[^\s,\/]+(,https?:\/\/[^\s,\/]+)*$/).required()
        .messages({ "string.pattern.base": "\"CORS_ORIGINS\" must be comma-separated origins like http://localhost:5173 (no spaces, no path, no trailing slash)" }),
    "TRUST_PROXY": Joi.number().integer().min(0).default(0),
});