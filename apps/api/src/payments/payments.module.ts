import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { PaymentsVerifier } from './payments.verifier';
import { BlockchainModule } from '../blockchain/blockchain.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [BlockchainModule, SubscriptionsModule],
  controllers: [PaymentsController],
  providers: [PaymentsService, PaymentsVerifier],
  exports: [PaymentsService],
})
export class PaymentsModule {}
