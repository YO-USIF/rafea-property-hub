import { expect, it } from 'bun:test';
import { contractorDues } from '../src/lib/contractorDues.ts';
const work = (id, kind, project_id, project_name, amount, contractor_name = 'أحمد', status = 'قيد المراجعة') => ({ id, kind, project_id, project_name, amount, contractor_name, number: id, date: '2026-12-06', description: '', status });
it('counts extracts only and subtracts only approved transfers', () => {
 const rows = contractorDues(['أحمد'], [work('1','extract','a','مشروع أ',100000), work('2','extract','b','مشروع ب',50000)], [
 { kind:'contractor',name:'أحمد',amount:30000,transferred:true }, {kind:'contractor',name:'أحمد',amount:10000}, {kind:'supplier',name:'أحمد',amount:5000,transferred:true}]);
 expect(rows[0]).toMatchObject({due:150000,transferred:30000,remaining:120000});
 expect(rows[0].projects).toEqual([{key:'a',name:'مشروع أ',due:100000,count:1},{key:'b',name:'مشروع ب',due:50000,count:1}]);
});
it('ignores assignment-order rows even if they reach the statement', () => {
 const rows = contractorDues(['أحمد'], [work('1','extract','a','مشروع أ',100000), work('2','assignment','b','مشروع ب',50000)], []);
 expect(rows[0]).toMatchObject({due:100000,remaining:100000});
 expect(rows[0].projects.map(p => p.name)).toEqual(['مشروع أ']);
});
it('keeps manual contractor names and external projects, without partial-name matching', () => {
 const rows = contractorDues(['أحمد'], [work('1','extract',null,'خارجي',200,'أحمد علي')], []);
 expect(rows.find(r=>r.name==='أحمد').due).toBe(0);
 expect(rows.find(r=>r.name==='أحمد علي').projects[0]).toMatchObject({name:'خارجي',due:200,count:1});
});
it('preserves separate project ids and decimal totals', () => {
 const r=contractorDues([], [work('1','extract','a','نفس الاسم',0.1),work('2','extract','a','نفس الاسم',0.2),work('3','extract','b','نفس الاسم',1)], [])[0];
 expect(r.projects).toHaveLength(2); expect(r.projects[0].due).toBe(0.3); expect(r.projects[0].count).toBe(2); expect(r.due).toBe(1.3);
});
it('deducts extracts marked paid in addition to approved transfers', () => {
 const rows = contractorDues(['الوتين الذهبي'], [
  work('1','extract','a','مشروع أ',1313402.34,'الوتين الذهبي','مدفوع'),
  work('2','extract','b','مشروع ب',46000,'الوتين الذهبي','مدفوع'),
  work('3','extract','c','مشروع ج',214107,'الوتين الذهبي','معتمد'),
  work('4','extract','d','مشروع د',6004.15,'الوتين الذهبي','قيد المراجعة'),
 ], [{kind:'contractor',name:'الوتين الذهبي',amount:80000,transferred:false}]);
 expect(rows[0]).toMatchObject({due:1579513.49,transferred:1359402.34,remaining:220111.15});
});
it('includes transferred balances without documents rather than hiding overpayments', () => {
 expect(contractorDues([],[],[{kind:'contractor',name:'يدوي',amount:100,transferred:true}])[0]).toMatchObject({name:'يدوي',remaining:-100,projects:[]});
});
