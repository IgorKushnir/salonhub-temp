import { OTP_PURPOSES, type OtpPurpose } from '@salonhub/shared';
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { CheckIn } from '../columns';

@Entity('otp_codes')
@Index(['destination', 'purpose'])
@CheckIn('otp_codes', 'purpose', OTP_PURPOSES)
export class OtpCode {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'text' })
  destination!: string;

  @Column({ type: 'text' })
  purpose!: OtpPurpose;

  @Column({ type: 'text' })
  code_hash!: string;

  @Column({ type: 'timestamptz' })
  expires_at!: Date;

  @Column({ type: 'integer', default: 0 })
  attempts!: number;

  @Column({ type: 'timestamptz', nullable: true })
  consumed_at!: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
