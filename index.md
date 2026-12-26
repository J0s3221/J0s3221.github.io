---
layout: default
title: Home
---

<section class="hero">
  <h1>Hi, I'm José Oliveira</h1>
  <p class="role">Telecommunications & Computer Engineer</p>
  <div class="signal-divider" aria-hidden="true">
    <svg viewBox="0 0 160 20"><polyline points="0,10 40,10 48,3 56,17 64,10 160,10" /></svg>
  </div>
</section>

<section class="band reveal" id="about">
  <div class="band-inner">
    <h2>About</h2>
    <p class="about-intro">I'm doing a Master's in Telecommunications and Computer Engineering. Away from that, I'm usually playing guitar, watching a film or reading. Step on a pedal to find out more.</p>

    <div class="about-grid">
      {% assign sorted_about = site.about | sort: "order" %}
      {% for entry in sorted_about %}
      <a href="{{ entry.url | relative_url }}"
         class="about-card pedal--{{ entry.pedal | default: 'cream' }} font--{{ entry.font | default: 'serif' }}{% if entry.cutout %} has-cutout{% endif %}"
         style="--cols: {{ entry.cols | default: 1 }}; --rows: {{ entry.rows | default: 2 }};">
        {% if entry.artwork %}<img class="card-art" src="{{ entry.artwork | relative_url }}" alt="">{% endif %}
        {% if entry.sticker %}<img class="card-sticker" src="{{ entry.sticker | relative_url }}" alt="">{% endif %}
        <span class="jack-label in" aria-hidden="true">Input</span>
        <span class="jack-label out" aria-hidden="true">Output</span>
        <div class="card-top">
          <span class="knobs" aria-hidden="true"><i></i><i></i><i></i></span>
        </div>
        <h3>{{ entry.title }}</h3>
        <p>{{ entry.teaser }}</p>
        {% if entry.image %}
        <div class="{% if entry.cutout %}card-cutout{% else %}card-image{% endif %}">
          <img src="{{ entry.image | relative_url }}" alt="{{ entry.image_alt | default: '' }}" loading="lazy">
        </div>
        {% endif %}
        <div class="card-foot">
          <span class="card-link">Open</span>
          <span class="footswitch" aria-hidden="true"></span>
        </div>
      </a>
      {% endfor %}
    </div>
  </div>
</section>

<section class="band band-alt reveal" id="projects-preview">
  <div class="band-inner" style="text-align:center;">
    <h2>Projects</h2>
    <p>Take a look at <a href="{{ '/projects/' | relative_url }}">what I've been building</a>.</p>
  </div>
</section>
