import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { TestimonialsService } from './testimonials.service';
import { CreateTestimonialDto } from './dto/create-testimonial.dto';
import { UpdateTestimonialDto } from './dto/update-testimonial.dto';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt.guard';

@Controller('testimonials')
export class TestimonialsController {
  constructor(private readonly testimonialsService: TestimonialsService) {}
  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Body() dto: CreateTestimonialDto) {
    return this.testimonialsService.create(dto);
  }

  @Get()
  findAll() {
    return this.testimonialsService.findAllSortedByDate();
  }

  @Get('active')
  async getActiveTestimonials() {
    return this.testimonialsService.findAllActiveSortedByDate();
  }

  // Public: the small photo of a testimonial shown on the home page. The link
  // carries ?v=<last edit>, so browsers may keep it for a year.
  @Get(':id/photo')
  async getPhoto(@Param('id') id: string, @Res() res: Response) {
    const photo = await this.testimonialsService.findActivePhoto(id);
    if (!photo) throw new NotFoundException('Photo not found');
    res.set({
      'Content-Type': 'image/webp',
      'Content-Length': String(photo.length),
      'Cache-Control': 'public, max-age=31536000, immutable',
    });
    res.send(photo);
  }

  @Get(':id')
  getById(@Param('id') id: string) {
    return this.testimonialsService.findById(id);
  }
  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateTestimonialDto) {
    return this.testimonialsService.updateById(id, dto);
  }
  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.testimonialsService.deleteById(id);
  }
  @UseGuards(JwtAuthGuard)
  @Patch('id/:id/toggle')
  toggle(@Param('id') id: string, @Body('on') on: boolean) {
    return this.testimonialsService.updateVisibilityById(id, on);
  }
}
