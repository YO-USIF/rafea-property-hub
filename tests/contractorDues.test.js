import { expect, it } from 'bun:test';
import { contractorDues } from '../src/lib/contractorDues.ts';
const work = (id, kind, project_id, project_name, amount, contractor_name = 'أحمد') => ({ id, kind, project_id, project_name, amount, contractor_name, number: id, date: '2026-12-06', description: '' });
it('combines extracts and assignments and subtracts only approved transfers', () => {
 const rows = contractorDues(['أحمد'], [work('1','extract','a','مشروع أ',100000), work('2','assignment','b','مشروع ب',50000)], [
 { kind:'contractor',name:'أحمد',amount:30000,transferred:true }, {kind:'contractor',name:'أحمد',amount:10000}, {kind:'supplier',name:'أحمد',amount:5000,transferred:true}]);
 expect(rows[0]).toMatchObject({due:150000,transferred:30000,remaining:120000});
 expect(rows[0].projects).toEqual([{key:'a',name:'مشروع أ',extracts:100000,assignments:0,due:100000,count:1},{key:'b',name:'مشروع ب',extracts:0,assignments:50000,due:50000,count:1}]);
});
it('keeps manual contractor names and external projects, without partial-name matching', () => {
 const rows = contractorDues(['أحمد'], [work('1','extract',null,'خارجي',200,'أحمد علي')], []);
 expect(rows.find(r=>r.name==='أحمد').due).toBe(0);
 expect(rows.find(r=>r.name==='أحمد علي').projects[0]).toMatchObject({name:'خارجي',due:200});
});
it('preserves separate project ids and decimal totals', () => {
 const r=contractorDues([], [work('1','extract','a','نفس الاسم',0.1),work('2','assignment','a','نفس الاسم',0.2),work('3','extract','b','نفس الاسم',1)], [])[0];
 expect(r.projects).toHaveLength(2); expect(r.projects[0].due).toBe(0.3); expect(r.due).toBe(1.3);
});
it('includes transferred balances without documents rather than hiding overpayments', () => {
 expect(contractorDues([],[],[{kind:'contractor',name:'يدوي',amount:100,transferred:true}])[0]).toMatchObject({name:'يدوي',remaining:-100,projects:[]});
});
