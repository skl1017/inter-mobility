import { Controller, Get } from '@nestjs/common';
import { Roles } from '../auth/auth.decorators.js';
import { type StudentSummary, StudentsService } from './students.service.js';

@Controller('api/students')
@Roles('admin')
export class StudentsController {
  constructor(private readonly students: StudentsService) {}

  // Every student at once (1 000, about 150 KB): the admin page pages them.
  @Get()
  list(): Promise<StudentSummary[]> {
    return this.students.list();
  }
}
