// Carregar dades extretes del conjunt rstudio en format json

fetch("./data/data_sankey_cancelacions.json")
    .then(response => response.json())
    .then(data => {
        drawSankey(data);
    });

fetch("./data/data_treemap_cancelacions.json")
    .then(response => response.json())
    .then(data => {
        drawTreemap(data);
    });

fetch("./data/data_bubble_cancelacions.json")
    .then(response => response.json())
    .then(data => {
        drawBubble(data);
    });

fetch("./data/data_sunburst_cancelacions.json")
    .then(response => response.json())
    .then(data => {
        drawSunburst(data);
    });

// Funció per dibuixar el Sankey
function drawSankey(data) {

    const container = document.getElementById("sankeyChart");
    const width = container.clientWidth;
    const height = 500;

    const svg = d3.select("#sankeyChart")
        .append("svg")
        .attr("width", width)
        .attr("height", height);

    const tooltip = d3.select("#tooltip");

    // Crear el generador Sankey
    const sankey = d3.sankey()
        .nodeWidth(20)
        .nodePadding(20)
        .extent([[1, 1], [width - 1, height - 1]]);


    // Convertir nombres → índices / modificació sino el Sankey mostra errors

    const nodeIndex = {};
    data.nodes.forEach((d, i) => nodeIndex[d.name] = i);

    data.links = data.links.map(d => ({
        source: nodeIndex[d.source],
        target: nodeIndex[d.target],
        value: d.value
    }));

    const graph = sankey({
        nodes: data.nodes.map(d => ({ ...d })),
        links: data.links.map(d => ({ ...d }))
    });


    // Colors personalitzats

    const color = d3.scaleOrdinal()
        .domain(["International", "Portugal", "City Hotel", "Resort Hotel", "Canceled", "Confirmed"])
        .range(["#1f77b4", "#2ca02c", "#9467bd", "#8c564b", "#d62728", "#17becf"]);


    // Dibuixar links d'animació

    svg.append("g")
        .selectAll("path")
        .data(graph.links)
        .join("path")
        .attr("d", d3.sankeyLinkHorizontal())
        .attr("stroke", d => color(d.source.name))
        .attr("stroke-width", 0)
        .attr("fill", "none")
        .attr("opacity", 0.4)
        .transition()
        .duration(800)
        .attr("stroke-width", d => Math.max(1, d.width));


    // Dibuixar els nodes

    svg.append("g")
        .selectAll("rect")
        .data(graph.nodes)
        .join("rect")
        .attr("x", d => d.x0)
        .attr("y", d => d.y0)
        .attr("width", d => d.x1 - d.x0)
        .attr("height", d => d.y1 - d.y0)
        .attr("fill", d => color(d.name))
        .attr("stroke", "#000")
        .on("mousemove", (event, d) => {
            tooltip.style("opacity", 1)
                .html(`<strong>${d.name}</strong><br>Fluxe total: ${d.value}`)
                .style("left", event.pageX + 15 + "px")
                .style("top", event.pageY + "px");
        })
        .on("mouseleave", () => tooltip.style("opacity", 0));


    // Etiquetes

    svg.append("g")
        .selectAll("text")
        .data(graph.nodes)
        .join("text")
        .attr("x", d => d.x0 - 6)
        .attr("y", d => (d.y1 + d.y0) / 2)
        .attr("dy", "0.35em")
        .attr("text-anchor", "end")
        .text(d => d.name)
        .attr("font-size", "14px")
        .attr("font-weight", "bold")
        .filter(d => d.x0 < width / 2)
        .attr("x", d => d.x1 + 6)
        .attr("text-anchor", "start");
}


// Funció per dibuixar el Treemap
function drawTreemap(data) {
    const container = document.getElementById("treemapChart");
    const width = container.clientWidth;
    const height = 600;

    const svg = d3.select("#treemapChart")
        .append("svg")
        .attr("width", width)
        .attr("height", height);

    const tooltip = d3.select("#tooltip");


    // Agrupar dades per hotel → país → estado
    const groupedData = {};

    data.forEach(d => {
        const hotel = d.hotel;
        const country = d.country;
        const status = d.status;

        if (!groupedData[hotel]) groupedData[hotel] = {};
        if (!groupedData[hotel][country]) groupedData[hotel][country] = {};

        if (!groupedData[hotel][country][status]) {
            groupedData[hotel][country][status] = 0;
        }
        groupedData[hotel][country][status] += d.value;
    });

    // Convertir a estructura jerárquica con un sol root
    const hierarchyData = {
        name: "Reservas",
        children: Object.entries(groupedData).map(([hotelName, countries]) => ({
            name: hotelName,
            children: Object.entries(countries).map(([countryName, statuses]) => ({
                name: countryName,
                children: Object.entries(statuses).map(([statusName, value]) => ({
                    name: statusName,
                    value: value,
                    hotel: hotelName,
                    country: countryName,
                    status: statusName,
                    avg_adr: data.find(d =>
                        d.hotel === hotelName && d.country === countryName && d.status === statusName)?.avg_adr || 0
                }))
            }))
        }))
    };

    // Crear jerarquía D3
    const root = d3.hierarchy(hierarchyData)
        .sum(d => d.value || 0)
        .sort((a, b) => b.value - a.value);



    // Aplicar treemap layout
    d3.treemap()
        .size([width, height])
        .padding(4)
        .round(true)(root);

    // Dibuixar els rectangles

    const color = d3.scaleOrdinal()
        .domain([...new Set(data.map(d => d.country))])
        .range(d3.schemeTableau10);

    svg.selectAll("rect")
        .data(root.leaves())
        .enter()
        .append("rect")
        .attr("x", d => d.x0)
        .attr("y", d => d.y0)
        .attr("width", 0)
        .attr("height", 0)
        .attr("fill", d => color(d.data.country))
        .on("mousemove", (event, d) => {
            tooltip.style("opacity", 1)
                .html(`
                    <strong>${d.data.hotel}</strong><br>
                    País: ${d.data.country}<br>
                    Estado: ${d.data.status}<br>
                    Reservas: ${d.data.value}<br>
                    ADR medio: ${d.data.avg_adr.toFixed(2)}€
                `)
                .style("left", (event.pageX + 15) + "px")
                .style("top", (event.pageY - 28) + "px");
        })
        .on("mouseleave", () => tooltip.style("opacity", 0))
        .transition()
        .duration(1000)
        .attr("width", d => d.x1 - d.x0)
        .attr("height", d => d.y1 - d.y0);

    // Etiquetes
    const labels = svg.selectAll("text")
        .data(root.leaves())
        .enter()
        .append("text")
        .attr("x", d => d.x0 + 4)
        .attr("y", d => d.y0 + 14)
        .attr("font-size", "12px")
        .attr("font-weight", "bold")
        .style("pointer-events", "none"); // per no interferir amb el tooltip
    labels.each(function (d) {
        const text = d3.select(this);

        // primera línia: país
        text.append("tspan")
            .attr("x", d.x0 + 4)
            .attr("dy", "0em")
            .text(d.data.country);

        // segona línia: estat
        text.append("tspan")
            .attr("x", d.x0 + 4)
            .attr("dy", "1.2em")
            .text(d.data.status);
    });

    // Mostrar text només si té sufucient espai en el rectangle
    labels.style("opacity", d =>
        (d.x1 - d.x0 > 50 && d.y1 - d.y0 > 30) ? 1 : 0
    );

}


// Funció Bubble Matrix
function drawBubble(data) {
    const container = document.getElementById("bubbleChart");
    const width = container.clientWidth;
    const height = 600;

    const svg = d3.select("#bubbleChart")
        .append("svg")
        .attr("width", width)
        .attr("height", height);

    // zoom
    const g = svg.append("g");
    const zoom = d3.zoom().scaleExtent([0.5, 5]).on("zoom", (event) => {
        g.attr("transform", event.transform);
    });
    svg.call(zoom);

    const tooltip = d3.select("#tooltip");

    // Escala de radio segons nombre de reserves
    const radiusScale = d3.scaleSqrt()
        .domain([0, d3.max(data, d => d.bookings)])
        .range([30, 100]);

    // Escala de color por país
    const color = d3.scaleOrdinal()
        .domain([...new Set(data.map(d => d.country))])
        .range(d3.schemeTableau10);

    // Crear nodes inicials
    const nodes = data.map(d => ({
        ...d,
        r: radiusScale(d.bookings),
        x: Math.random() * width,
        y: Math.random() * height
    }));

    // Simulació de forces
    const simulation = d3.forceSimulation(nodes)
        .force("x", d3.forceX(width / 2).strength(0.05))
        .force("y", d3.forceY(height / 2).strength(0.05))
        .force("collide", d3.forceCollide(d => d.r + 2))
        .on("tick", ticked);

    // Dibuixar les bombolles
    const circles = g.selectAll("circle")
        .data(nodes)
        .enter()
        .append("circle")
        .attr("r", d => d.r)
        .attr("fill", d => color(d.country))
        .attr("stroke", "#333")
        .attr("stroke-width", 1)
        .on("mousemove", (event, d) => {
            tooltip.style("opacity", 1)
                .html(`
                    <strong>${d.country_name}</strong><br>
                    Hotel: ${d.hotel}<br>
                    Bookings: ${d.bookings}<br>
                    Canceled: ${d.canceled}<br>
                    Cancel rate: ${d.cancel_rate.toFixed(1)}%<br>
                    avg_ADR: ${d.avg_adr.toFixed(2)}€<br>
                    avg_Stay: ${d.avg_stay.toFixed(2)} noches<br>
                    Total_revenue: ${d.total_revenue.toFixed(0)}€
                `)
                .style("left", (event.pageX + 15) + "px")
                .style("top", (event.pageY - 28) + "px");
        })
        .on("mouseleave", () => tooltip.style("opacity", 0));

    // Efecte hover a les bombolles
    circles.on("mouseover", function (event, d) {
        d3.select(this).transition().duration(150).attr("stroke-width", 3).attr("stroke", "#000");
    }).on("mouseout", function (event, d) {
        d3.select(this).transition().duration(150).attr("stroke-width", 1).attr("stroke", "#333");
    });

    // Etiquetes
    const labels = g.selectAll("text")
        .data(nodes)
        .enter()
        .append("text")
        .attr("text-anchor", "middle")
        .attr("font-size", "12px")
        .attr("font-weight", "bold")
        .attr("pointer-events", "none");

    labels.each(function (d) {
        const text = d3.select(this);

        // Primera línia codi pais
        text.append("tspan")
            .attr("x", d.x)
            .attr("dy", "0em")
            .text(d.country);

        // Segona línia hotel
        text.append("tspan")
            .attr("x", d.x)
            .attr("dy", "1.2em")
            .text(d.hotel);
    });

    // Mostrar etiquetes només si la bombolla té suficient mida
    labels.each(function (d) {
        const text = d3.select(this);
        let size = 12;
        text.style("font-size", size + "px");
        while (this.getBBox().width > d.r * 1.8 && size > 6) {
            size--;
            text.style("font-size", size + "px");
        }
    });
    // Funció d'actualització
    function ticked() {
        circles
            .attr("cx", d => d.x)
            .attr("cy", d => d.y);

        labels
            .attr("x", d => d.x)
            .attr("y", d => d.y - 4);

        labels.selectAll("tspan")
            .attr("x", d => d.x);
    }
}

function drawSunburst(data) {
    const container = document.getElementById("sunburstChart");
    const width = container.clientWidth;
    const height = 600;
    const radius = Math.min(width, height) / 2 - 10;

    d3.select("#sunburstChart").selectAll("*").remove();

    const svg = d3.select("#sunburstChart")
        .append("svg")
        .attr("width", width)
        .attr("height", height)
        .append("g")
        .attr("transform", `translate(${width / 2}, ${height / 2})`);

    const tooltip = d3.select("#tooltip");

    const grouped = {};

    data.forEach(d => {
        grouped[d.hotel] ??= {};
        grouped[d.hotel][d.country] ??= {};
        grouped[d.hotel][d.country][d.status] = {
            value: d.value,
            avg_adr: d.avg_adr,
            country_name: d.country_name
        };
    });

    const hierarchyData = {
        name: "Reservas",
        children: Object.entries(grouped).map(([hotel, countries]) => ({
            name: hotel,
            children: Object.entries(countries).map(([country, statuses]) => ({
                name: country,
                children: Object.entries(statuses).map(([status, info]) => ({
                    name: status,
                    value: info.value,
                    avg_adr: info.avg_adr,
                    country_name: info.country_name
                }))
            }))
        }))
    };

    const root = d3.hierarchy(hierarchyData)
        .sum(d => d.value || 0)
        .sort((a, b) => b.value - a.value);

    const partition = d3.partition()
        .size([2 * Math.PI, root.height + 1]);

    partition(root);

    const radiusScale = d3.scaleLinear()
        .domain([0, root.height + 1])
        .range([0, radius]);

    const arc = d3.arc()
        .startAngle(d => d.x0)
        .endAngle(d => d.x1)
        .innerRadius(d => radiusScale(d.y0))
        .outerRadius(d => radiusScale(d.y1));

    const color = d3.scaleOrdinal(d3.schemeTableau10);

    let focus = root;

    const path = svg.selectAll("path")
        .data(root.descendants().filter(d => d.depth))
        .enter()
        .append("path")
        .attr("d", arc)
        .attr("fill", d => {
            const country = d.ancestors().find(a => a.depth === 2);
            return country ? color(country.data.name) : "#ccc";
        })
        .attr("stroke", "#fff")
        .style("cursor", "pointer")
        .on("click", (event, d) => zoom(d))
        .on("mousemove", (event, d) => {
            const isLeaf = !d.children;
            tooltip
                .style("opacity", 1)
                .html(`
                    <strong>${d.data.name}</strong><br>
                    Valor: ${d.value}<br>
                    ${isLeaf ? `ADR medio: ${d.data.avg_adr.toFixed(2)}<br>` : ""}
                    ${isLeaf ? `País: ${d.data.country_name}` : ""}
                `)
                .style("left", (event.pageX + 15) + "px")
                .style("top", (event.pageY - 28) + "px");
        })
        .on("mouseleave", () => tooltip.style("opacity", 0));

    const label = svg.append("g")
        .attr("pointer-events", "none")
        .selectAll("text")
        .data(root.descendants().filter(d => d.depth === 2 || d.depth === 3))
        .enter()
        .append("text")
        .attr("dy", "0.35em")
        .attr("font-size", d => d.depth === 2 ? "12px" : "10px")
        .attr("font-weight", d => d.depth === 2 ? "600" : "400")
        .attr("text-anchor", "middle")
        .text(d => d.data.name);

    function labelTransform(d) {
        const angle = (d.x0 + d.x1) / 2 * 180 / Math.PI - 90;
        const rotate = angle < 180 ? angle : angle + 180;
        const r = (radiusScale(d.y0) + radiusScale(d.y1)) / 2;
        return `rotate(${rotate}) translate(${r},0)`;
    }

    function labelVisible(d) {
        const angle = d.x1 - d.x0;
        const r = radiusScale(d.y1) - radiusScale(d.y0);
        return angle * r > (d.depth === 2 ? 50 : 35);
    }

    function zoom(d) {

        focus = d === focus ? root : d;

        const transition = svg.transition().duration(750);

        root.each(n => {
            n.target = {
                x0: Math.max(0, Math.min(2 * Math.PI,
                    (n.x0 - focus.x0) / (focus.x1 - focus.x0) * 2 * Math.PI)),
                x1: Math.max(0, Math.min(2 * Math.PI,
                    (n.x1 - focus.x0) / (focus.x1 - focus.x0) * 2 * Math.PI)),
                y0: Math.max(0, n.y0 - focus.y0),
                y1: Math.max(0, n.y1 - focus.y0)
            };
        });

        path.transition(transition)
            .attrTween("d", d => () => arc(d.target));

        label.transition(transition)
            .attr("transform", d => labelTransform(d.target))
            .style("opacity", d => labelVisible(d.target) ? 1 : 0);
    }

    zoom(root);
}

// efecte animació scroll

const containers = document.querySelectorAll('.chart-wrapper');

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
        } else {
            entry.target.classList.remove('visible');
        }
    });
}, {
    threshold: 0.5
});

containers.forEach(container => observer.observe(container));