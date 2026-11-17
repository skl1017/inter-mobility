type Student = {
  id: number;
  attributes: Record<string, unknown>;
  score: number;
  currentUni: University | undefined;
  index: number;
  wishes: University[];
};

type University = {
  id: number;
  students: Student[];
  limit: number;
};

function resolve(students: [Student], unis: [University])
{
    let s: Student | undefined;
    while (s = students.find(s => !s.currentUni && s.index < s.wishes.length)){
        const uni = s.wishes[s.index];
        if (uni.students.length < uni.limit){
            s.currentUni = uni
            uni.students.push(s);
        } else {
            const lowest = uni.students.reduce((a, b)=>(a.score < b.score ? a : b));
            if (s.score > lowest.score){
                lowest.currentUni = undefined;
                uni.students = uni.students.filter(x => x !== lowest);

                uni.students.push(s);
                s.currentUni = uni
            }
        }
        s.index += 1;
    }
}
