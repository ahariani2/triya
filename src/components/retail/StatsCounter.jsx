import React from 'react';

const STATS = [
  {
    value: "500+",
    label: "Eget ante nunc venenatis tristique sit rutrum purus in penatibus quam."
  },
  {
    value: "280",
    label: "Cubilia luctus ac viverra donec euismod. Proto at dis proto proto elit."
  },
  {
    value: "98%",
    label: "Orci phasellus in col aliquam blandit. Libero mi tortor natoque cras."
  }
];

function StatsCounter() {
  return (
    <section className="py-16 px-4 sm:px-6 lg:px-8 bg-[#FDFBF9] border-t border-[#E9DEC4]">
      <div className="max-w-5xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 text-center">
          
          {STATS.map((stat, i) => (
            <div key={i} className="flex flex-col gap-3 p-4">
              <span className="text-4xl sm:text-5xl font-serif font-light text-[#B8725C] tracking-tight">
                {stat.value}
              </span>
              <p className="text-xs text-[#8C8C8C] font-light leading-relaxed max-w-xs mx-auto">
                {stat.label}
              </p>
            </div>
          ))}

        </div>
      </div>
    </section>
  );
}

export default StatsCounter;
