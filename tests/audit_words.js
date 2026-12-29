// Audit: every card, work and place in the words players get, one line each, to read against the data.
for(const c of CARDS) print(c.id+' '+c.name+' | '+DEEP.line(c.id)+(DEEP.needs(c.id)?' || '+DEEP.needs(c.id):''));
print(''); for(const z of WORKS) print('*'+z.id+' '+z.name+' | '+DEEP.work(z.id));
