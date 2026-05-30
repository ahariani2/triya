import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const REVIEWS = [
  {
    text: "Even better than expected! My company logo is a little intricate but Triya was able to create the most perfect glitter confetti for me. It was also well packaged/neatly packed. 10/10!",
    author: "— Maria"
  },
  {
    text: "Sweetest little detail that made the entire event! Incredibly efficient to work with & was able to order, then receive the items within 48 hours. Can't wait to order more in the future!",
    author: "— Louisa B."
  },
  {
    text: "We ordered custom confetti of our logo for our organization's 100 year anniversary. So far we've decorated a cupcake table with them and they looked so cute! We'll be using them again.",
    author: "— Erin H."
  },
  {
    text: "I added this to an awards evening that I organised. Fantastic addition to the table and everyone loved the smaller things. Customer service was fantastic. Everything was amazing.",
    author: "— Fiona"
  },
  {
    text: "Always a pleasure to work with for our custom business logos. We use the confetti for our events and it is always a hit.",
    author: "— Jennifer M."
  },
  {
    text: "She turned my logo into confetti and it’s perfect! Came out exactly how I wanted!",
    author: "— Darla & Stephanie R."
  },
  {
    text: "Our confetti turned out so cute! It was absolutely perfect and we will order again for the next Christmas party! Preview turnaround was very swift and exactly what was promised.",
    author: "— Shanti G."
  },
  {
    text: "We had logo confetti made for a company event, it turned out so much better than we expected! Seller was quick to respond to my questions. Easy to work with!",
    author: "— Megan & Suzanne"
  },
  {
    text: "She went absolutely above and beyond to help design glittery confetti that would suit our logo. They are perfect and so so cute. I cannot recommend her items enough!",
    author: "— Nioaka"
  },
  {
    text: "Trisha was helpful and responsive, and the confetti turned out so great! We will be using them against black table settings in a ballroom where the lighting will be mid-level.",
    author: "— Christina H. & Kate L."
  },
  {
    text: "These turned out perfect for our event! Trisha was so helpful and communicative and the quality of the confetti was great. Would definitely recommend!",
    author: "— Erika P."
  },
  {
    text: "Our Confetti turned out so good!! They shipped super fast!! We are very pleased with the product and service we received!! I would highly recommend!!",
    author: "— Jodi & Jessica P."
  },
  {
    text: "Trisha was able to work with me to quickly get a custom order made and sent for a tight deadline. Everything arrived in time and was just perfect! I love her work!",
    author: "— Lisa M."
  },
  {
    text: "This item exceeded my expectations! It’s really good quality material and it looks super cute! 10/10 recommend. Awesome customer service and shipping was extremely fast!",
    author: "— Joleigh & DeArblique"
  }
];

export default function Testimonials() {
  const scrollContainerRef = useRef(null);

  const scroll = (direction) => {
    if (scrollContainerRef.current) {
      // Scroll by 420px (about one card width + gaps)
      const scrollAmount = direction === 'left' ? -420 : 420;
      scrollContainerRef.current.scrollBy({
        left: scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  return (
    <section className="bg-triya-peach py-16">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-6">
          <span className="font-lato text-xs md:text-sm font-extrabold tracking-[0.25em] text-triya-terracotta mb-2 block uppercase">
            REVIEWS
          </span>
          <h2 className="font-serif text-3xl md:text-4xl lg:text-5xl text-triya-espresso leading-tight font-light">
            Customer Testimonials
          </h2>
        </div>

        {/* Relative Slider Container Wrapper */}
        <div className="relative group max-w-6xl mx-auto">
          
          {/* Left Arrow Button */}
          <button
            onClick={() => scroll('left')}
            className="absolute -left-6 top-1/2 transform -translate-y-1/2 z-20 bg-white hover:bg-triya-coral hover:text-white text-triya-espresso w-12 h-12 rounded-full border border-triya-apricot/30 shadow-md flex items-center justify-center transition-all duration-200 focus:outline-none opacity-0 md:opacity-75 group-hover:opacity-100 hidden md:flex"
            aria-label="Scroll testimonials left"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          {/* Scrolling Viewport */}
          <div ref={scrollContainerRef} className="review-viewport">
            {REVIEWS.map((review, idx) => (
              <div key={idx} className="review-card">
                <p className="review-text">{review.text}</p>
                <span className="review-author">{review.author}</span>
              </div>
            ))}
          </div>

          {/* Right Arrow Button */}
          <button
            onClick={() => scroll('right')}
            className="absolute -right-6 top-1/2 transform -translate-y-1/2 z-20 bg-white hover:bg-triya-coral hover:text-white text-triya-espresso w-12 h-12 rounded-full border border-triya-apricot/30 shadow-md flex items-center justify-center transition-all duration-200 focus:outline-none opacity-0 md:opacity-75 group-hover:opacity-100 hidden md:flex"
            aria-label="Scroll testimonials right"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

        </div>

      </div>
    </section>
  );
}
