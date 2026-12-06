import { Injectable, Logger } from "@nestjs/common";
import { Transporter, createTransport } from "nodemailer";
import { ConfigService } from "@nestjs/config";
import { OtpPurpose } from "../generated/prisma/client";

@Injectable()
export class MailService {

    private readonly transporter: Transporter;

    private readonly otpMessages: Record<OtpPurpose, { subject: string; intro: string }> =
        {
            PASSWORD_RESET: {
                subject: 'رمز إعادة تعيين كلمة المرور',
                intro: 'رمز إعادة تعيين كلمة المرور',
            },
            EMAIL_VERIFICATION: {
                subject: 'رمز تفعيل البريد الإلكتروني',
                intro: 'رمز تفعيل بريدك الإلكتروني',
            },
        };


    constructor(private config: ConfigService) {

        const host = config.get<string>('MAIL_HOST');
        const port = config.get<number>('MAIL_PORT');
        const user = config.get<string>('MAIL_USER');
        const pass = config.get<string>('MAIL_PASS');

        this.transporter =
            createTransport({
                host,
                port,
                secure: port === 465,
                auth: { user, pass }
            });

    };

    async sendOtp(to: string, otp: string, purpose: OtpPurpose) {

        const { subject, intro } = this.otpMessages[purpose];

        await this.transporter.sendMail({
            from: `"${this.config.get<string>('MAIL_FROM_NAME')}" <${this.config.get<string>('MAIL_FROM')}>`,
            to,
            subject,
            text: `${intro}: ${otp}\nصالح لمدة 10 دقائق. إذا لم تطلبه فتجاهل هذه الرسالة.`,
        });

    };

    async sendPasswordChanged(to: string) {

        await this.transporter.sendMail({
            from: `"${this.config.get<string>('MAIL_FROM_NAME')}" <${this.config.get<string>('MAIL_FROM')}>`,
            to,
            subject: 'تم تغيير كلمة المرور',
            text: 'تم تغيير كلمة مرور حسابك للتو. إذا لم تكن أنت من فعل ذلك فتواصل معنا فوراً.',
        });

    };

};