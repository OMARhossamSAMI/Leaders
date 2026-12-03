import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import {
  Testimonial,
  TestimonialDocument,
} from '../Schemas/testimonials.schema';
import { CreateTestimonialDto } from './dto/create-testimonial.dto';
import { UpdateTestimonialDto } from './dto/update-testimonial.dto';
import { photoUrl, photoVersion, smallPhoto } from './photo';

@Injectable()
export class TestimonialsService {
  constructor(
    @InjectModel(Testimonial.name)
    private readonly testimonialModel: Model<TestimonialDocument>,
  ) {}

  async create(dto: CreateTestimonialDto): Promise<Testimonial> {
    const testimonial = new this.testimonialModel(dto);
    return testimonial.save();
  }

  async findAllSortedByDate(): Promise<Testimonial[]> {
    return this.testimonialModel.find().sort({ dateCreated: -1 }).exec();
  }

  // The public home page list: everything but the photo itself, which is a
  // large data URL. Each item links to its small, cached photo instead.
  async findAllActiveSortedByDate() {
    const rows = await this.testimonialModel
      .find({ on: true })
      .select('-profilePhoto')
      .sort({ dateCreated: -1 })
      .lean()
      .exec();
    return rows.map((t) => ({ ...t, photoUrl: photoUrl(t) }));
  }

  /** The small WebP photo of a testimonial shown on the site, or null. */
  async findActivePhoto(id: string): Promise<Buffer | null> {
    if (!isValidObjectId(id)) return null;
    const t = await this.testimonialModel
      .findOne({ _id: id, on: true })
      .select('profilePhoto dateCreated dateUpdated')
      .lean()
      .exec();
    if (!t) return null;
    return smallPhoto(`${id}:${photoVersion(t)}`, t.profilePhoto);
  }

  async findById(id: string): Promise<Testimonial> {
  const testimonial = await this.testimonialModel.findById(id).exec();
  if (!testimonial) throw new NotFoundException('Testimonial not found');
  return testimonial;
}


  async updateById(
  id: string,
  dto: UpdateTestimonialDto,
): Promise<Testimonial> {
  const updated = await this.testimonialModel
    .findByIdAndUpdate(id, dto, { new: true })
    .exec();

  if (!updated) throw new NotFoundException('Testimonial not found');
  return updated;
}
async deleteById(id: string): Promise<{ message: string }> {
  const result = await this.testimonialModel.findByIdAndDelete(id).exec();
  if (!result) throw new NotFoundException('Testimonial not found');
  return { message: 'Testimonial deleted successfully' };
}
async updateVisibilityById(id: string, on: boolean): Promise<Testimonial> {
  const updated = await this.testimonialModel.findByIdAndUpdate(
    id,
    { on },
    { new: true },
  ).exec();

  if (!updated) throw new NotFoundException('Testimonial not found');
  return updated;
}


}
