import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RegisterSupplierDto {

    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    companyName: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    contactName: string;

    @IsEmail()
    email: string;

    @IsString()
    @MinLength(8)
    @MaxLength(72)
    password: string;

    @Matches(/^\+?\d{7,15}$/, { message: 'Invalid phone number' })
    phone: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    address: string;

};