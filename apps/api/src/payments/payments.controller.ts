import {
  Body,
  Controller,
  Get,
  Param,
  Post,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { CreatePaymentRequestDto, SubmitTxDto } from './dto/payments.dto';

@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly blockchain: BlockchainService,
  ) {}

  // List supported chains + USDC token addresses for the client.
  @Public()
  @Get('chains')
  chains() {
    return this.blockchain.getSupportedChains();
  }

  @Post('request')
  createRequest(
    @CurrentUser('id') userId: string,
    @Body() dto: CreatePaymentRequestDto,
  ) {
    return this.payments.createRequest(userId, dto);
  }

  @Post(':id/submit')
  submit(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: SubmitTxDto,
  ) {
    return this.payments.submitTx(userId, id, dto.txHash);
  }

  @Get('mine')
  mine(@CurrentUser('id') userId: string) {
    return this.payments.listMine(userId);
  }

  @Get(':id')
  status(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.payments.getStatus(userId, id);
  }
}
