import { CreateDateColumn, Entity, Index, PrimaryColumn } from 'typeorm';
import { BelongsTo } from '../columns';
import { Business } from './business.entity';
import { User } from './user.entity';

@Entity('favorites')
export class Favorite {
  @PrimaryColumn({ type: 'uuid' })
  user_id!: string;

  @BelongsTo(() => User, 'user_id', 'CASCADE')
  user?: User;

  @Index()
  @PrimaryColumn({ type: 'uuid' })
  business_id!: string;

  @BelongsTo(() => Business, 'business_id', 'CASCADE')
  business?: Business;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
