import { AUTH_PROVIDERS, type AuthProvider } from '@salonhub/shared';
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { BelongsTo, CheckIn } from '../columns';
import { User } from './user.entity';

@Entity('auth_identities')
@Unique(['provider', 'provider_subject'])
@CheckIn('auth_identities', 'provider', AUTH_PROVIDERS)
export class AuthIdentity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  user_id!: string;

  @BelongsTo(() => User, 'user_id', 'CASCADE')
  user?: User;

  @Column({ type: 'text' })
  provider!: AuthProvider;

  @Column({ type: 'text' })
  provider_subject!: string;

  @Column({ type: 'text', nullable: true })
  email!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
