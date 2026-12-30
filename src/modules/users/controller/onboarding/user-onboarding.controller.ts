import {
  Body,
  ConflictException,
  Controller,
  Get,
  Patch,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '@app/modules/auth/guards/jwt-auth/jwt-auth.guard';
import { CurrentUserId } from '@modules/auth/decorators/current-user-id.decorator';
import {
  OnboardingResponseDto,
  ResolveOnboardingDto,
} from '@modules/users/dto/onboarding.dto';
import { UserOnboardingService } from '@modules/users/services/onboarding/user-onboarding.service';

@ApiTags('Usuarios')
@ApiBearerAuth('access-token')
@ApiCookieAuth('browser-cookie')
@ApiExtraModels(OnboardingResponseDto)
@ApiOkResponse({
  schema: {
    type: 'object',
    properties: {
      message: { type: 'string' },
      data: { $ref: getSchemaPath(OnboardingResponseDto) },
    },
  },
})
@UseGuards(JwtAuthGuard)
@Controller('users/me/onboarding')
export class UserOnboardingController {
  constructor(private readonly onboarding: UserOnboardingService) {}

  @Get()
  @ApiOperation({
    summary: 'Consultar el estado del recorrido introductorio propio',
  })
  async get(@CurrentUserId() userId: string) {
    return {
      message: 'Estado del recorrido',
      data: await this.onboarding.get(userId),
    };
  }

  @Patch()
  @ApiConflictResponse({
    description:
      'La cuenta autenticada cambió; expectedUserId no coincide con el usuario del JWT.',
  })
  @ApiOperation({
    summary: 'Completar u omitir el recorrido introductorio propio',
  })
  async resolve(
    @CurrentUserId() userId: string,
    @Body() dto: ResolveOnboardingDto,
  ) {
    if (dto.expectedUserId !== userId) {
      throw new ConflictException(
        'La cuenta autenticada cambió. Vuelve a ingresar.',
      );
    }
    return {
      message: 'Estado del recorrido actualizado',
      data: await this.onboarding.resolve(userId, dto.status),
    };
  }
}
