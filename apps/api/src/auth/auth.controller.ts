import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { Public } from '../common/decorators/public.decorator';
import {
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import {
  LoginDto,
  RefreshDto,
  RegisterDto,
  RequestResetDto,
  ResetPasswordDto,
} from './dto/auth.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Public()
  @HttpCode(200)
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Public()
  @HttpCode(200)
  @Post('refresh')
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @HttpCode(200)
  @Post('logout')
  logout(
    @CurrentUser('id') userId: string,
    @Body() dto: RefreshDto,
  ) {
    return this.auth.logout(userId, dto.refreshToken);
  }

  @Public()
  @HttpCode(200)
  @Post('password/request-reset')
  requestReset(@Body() dto: RequestResetDto) {
    return this.auth.requestReset(dto);
  }

  @Public()
  @HttpCode(200)
  @Post('password/reset')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto);
  }
}
