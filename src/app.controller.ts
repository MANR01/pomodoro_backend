import { Controller, Get, Header } from '@nestjs/common';
import { ApiExcludeEndpoint, ApiOperation } from '@nestjs/swagger';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'Obtener presentación de la API' })
  @ApiExcludeEndpoint()
  @Header('Content-Type', 'text/html; charset=utf-8')
  getPresentation(): string {
    return this.appService.getPresentation();
  }
}
