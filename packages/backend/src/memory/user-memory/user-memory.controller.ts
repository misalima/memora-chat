import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from 'src/auth/guards/jwt-auth.guard';
import { UpdateUserMemoryDto } from './dto/update-user-memory.dto';
import { UserMemoryService } from './user-memory.service';

@Controller('memories')
@UseGuards(JwtAuthGuard)
export class UserMemoryController {
  constructor(private readonly userMemoryService: UserMemoryService) {}

  @Get()
  list(@Request() req: AuthenticatedRequest) {
    return this.userMemoryService.listForUser(req.user.userId);
  }

  @Delete()
  clear(@Request() req: AuthenticatedRequest) {
    return this.userMemoryService.clearForUser(req.user.userId);
  }

  @Patch(':id')
  update(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateUserMemoryDto,
  ) {
    return this.userMemoryService.updateForUser(req.user.userId, id, dto);
  }

  @Delete(':id')
  deleteOne(@Request() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.userMemoryService.deleteForUser(req.user.userId, id);
  }
}
