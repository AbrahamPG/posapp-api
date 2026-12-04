
import { IsIn } from 'class-validator';

export class UpdateReservationStatusDto {
  @IsIn([
    'CONFIRMED',
    'REJECTED',
    'CANCELLED',
    'COMPLETED',
    'NO_SHOW',
  ])
  status:
    | 'CONFIRMED'
    | 'REJECTED'
    | 'CANCELLED'
    | 'COMPLETED'
    | 'NO_SHOW';
}
