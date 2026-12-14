import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Student, type StudentAttributes } from './student.entity.js';

export type StudentSummary = {
  id: number;
  email: string;
  attributes: StudentAttributes;
  // Destination ids, favourite first.
  wishes: number[];
};

@Injectable()
export class StudentsService {
  constructor(private readonly dataSource: DataSource) {}

  // Explicit mapping: the account's password hash never leaves the server.
  async list(): Promise<StudentSummary[]> {
    const students = await this.dataSource.getRepository(Student).find({
      relations: { user: true, wishes: true },
      order: { id: 'ASC' },
    });
    return students.map(({ id, user, attributes, wishes }) => ({
      id,
      email: user.email,
      attributes,
      wishes: [...wishes]
        .sort((a, b) => a.rank - b.rank)
        .map((wish) => wish.destinationId),
    }));
  }
}
