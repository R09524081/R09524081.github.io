<h2 id="talks" style="margin: 2px 0px 10px;">Talks</h2>

<div class="publications" style="margin-top: 0;">
<ol class="bibliography" style="margin: 0 0 20px;">

{% for talk in site.data.talks.main %}

<li style="min-height: 0; margin-bottom: 0.75rem;">
  <div class="title" style="font-weight: bolder;"><a href="{{ talk.slides }}" target="_blank" rel="noopener">{{ talk.title }}</a></div>
  <div class="periodical"><em>{{ talk.event }}</em></div>
  <div class="links">
    <a href="{{ talk.slides }}" class="btn btn-sm z-depth-0" role="button" target="_blank" rel="noopener" style="font-size:12px;">Slides</a>
    <small>Interactive deck: use the arrow keys to navigate, F for fullscreen.</small>
  </div>
</li>

{% endfor %}

</ol>
</div>
