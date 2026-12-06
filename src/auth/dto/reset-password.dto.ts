import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';


export class ResetPasswordDto {
    @IsEmail()
    email: string;

    @Matches(/^\d{6}$/, { message: 'otp must be 6 digits' })
    otp: string;

    @IsString()
    @MinLength(8)
    @MaxLength(72)
    newPassword: string;
}